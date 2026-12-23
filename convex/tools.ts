import { mutation, query, QueryCtx, MutationCtx } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { Id } from "./_generated/dataModel";
import { requireUser, getCurrentUser } from "./users";
import { categoryValidator, conditionValidator } from "./schema";

type Ctx = QueryCtx | MutationCtx;

const NAME_MAX = 80;
const DESCRIPTION_MAX = 500;
const LIST_LIMIT = 200;

// Never trust what the browser sends: trim it and enforce length limits here.
function cleanText(value: string, field: string, max: number): string {
  const text = value.trim();
  if (text.length === 0) throw new ConvexError(`${field} is required.`);
  if (text.length > max) throw new ConvexError(`${field} must be ${max} characters or fewer.`);
  return text;
}

// Hands out the next catalogue number: LL-001, LL-002, ...
// Mutations run as transactions, so two people listing at the same
// moment can never receive the same number.
async function nextToolCode(ctx: MutationCtx): Promise<string> {
  const counter = await ctx.db
    .query("counters")
    .withIndex("by_name", (q) => q.eq("name", "tools"))
    .unique();
  const next = (counter?.value ?? 0) + 1;
  if (counter) {
    await ctx.db.patch(counter._id, { value: next });
  } else {
    await ctx.db.insert("counters", { name: "tools", value: next });
  }
  return `LL-${String(next).padStart(3, "0")}`;
}

// A tool is unavailable while it has an approved (not yet returned) loan.
async function isOnLoan(ctx: Ctx, toolId: Id<"tools">): Promise<boolean> {
  const loans = await ctx.db
    .query("loans")
    .withIndex("by_tool", (q) => q.eq("toolId", toolId))
    .collect();
  return loans.some((loan) => loan.status === "approved");
}

// PUBLIC: anyone, signed in or not. Available tools: code, name and category only.
// No owner details leave the server.
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db.query("tools").order("desc").take(LIST_LIMIT);
    const result = [];
    for (const tool of tools) {
      if (await isOnLoan(ctx, tool._id)) continue;
      result.push({ _id: tool._id, code: tool.code, name: tool.name, category: tool.category });
    }
    return result;
  },
});

// SIGNED IN: all tools with availability, optionally filtered by category.
export const listForMembers = query({
  args: { category: v.optional(categoryValidator) },
  handler: async (ctx, { category }) => {
    const me = await getCurrentUser(ctx);
    if (!me) return null; // not signed in, or account still being created

    const tools = category
      ? await ctx.db
          .query("tools")
          .withIndex("by_category", (q) => q.eq("category", category))
          .order("desc")
          .take(LIST_LIMIT)
      : await ctx.db.query("tools").order("desc").take(LIST_LIMIT);

    return await Promise.all(
      tools.map(async (tool) => {
        const owner = await ctx.db.get(tool.ownerId);
        return {
          _id: tool._id,
          code: tool.code,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          available: !(await isOnLoan(ctx, tool._id)),
          ownerName: owner?.name ?? "A neighbour",
          ownerTrusted: owner?.trustedLender ?? false,
          isMine: tool.ownerId === me._id,
        };
      })
    );
  },
});

// SIGNED IN: only the caller's own listings ("My listings").
export const myListings = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me) return null;

    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", me._id))
      .order("desc")
      .collect();

    return await Promise.all(
      tools.map(async (tool) => ({
        ...tool,
        available: !(await isOnLoan(ctx, tool._id)),
      }))
    );
  },
});

// SIGNED IN: list a new tool. The owner is always the caller, never taken from input.
export const create = mutation({
  args: {
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const name = cleanText(args.name, "Name", NAME_MAX);
    const description = cleanText(args.description, "Description", DESCRIPTION_MAX);
    return await ctx.db.insert("tools", {
      code: await nextToolCode(ctx),
      ownerId: me._id,
      name,
      category: args.category,
      condition: args.condition,
      description,
    });
  },
});

// OWNER ONLY: edit your own listing. The catalogue number never changes.
export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new ConvexError("That tool no longer exists.");
    if (tool.ownerId !== me._id) throw new ConvexError("You can only edit your own listings.");

    await ctx.db.patch(args.toolId, {
      name: cleanText(args.name, "Name", NAME_MAX),
      category: args.category,
      condition: args.condition,
      description: cleanText(args.description, "Description", DESCRIPTION_MAX),
    });
  },
});

// OWNER or ADMIN: remove a listing.
export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool) throw new ConvexError("That tool no longer exists.");

    const isOwner = tool.ownerId === me._id;
    const isAdmin = me.role === "admin";
    if (!isOwner && !isAdmin) throw new ConvexError("You can only remove your own listings.");

    // Don't delete a tool someone is holding right now.
    if (await isOnLoan(ctx, toolId)) {
      throw new ConvexError("This tool is out on loan. Mark it returned before removing it.");
    }

    // Close any pending requests so borrowers aren't left waiting.
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", toolId))
      .collect();
    for (const loan of loans) {
      if (loan.status === "pending") {
        await ctx.db.patch(loan._id, { status: "cancelled" });
      }
    }

    await ctx.db.delete(toolId);
  },
});