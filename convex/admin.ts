import { mutation, query, QueryCtx } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { getCurrentUser, requireAdmin } from "./users";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

// For admin pages: null while signing in, an error if the caller isn't an admin.
async function adminOrNull(ctx: QueryCtx) {
  const me = await getCurrentUser(ctx);
  if (!me) return null;
  if (me.role !== "admin") throw new ConvexError("Only admins can view this.");
  return me;
}

// ADMIN: every loan in the system, newest first.
export const allLoans = query({
  args: {},
  handler: async (ctx) => {
    if (!(await adminOrNull(ctx))) return null;

    const loans = await ctx.db.query("loans").order("desc").take(500);
    return await Promise.all(
      loans.map(async (loan) => {
        const tool = await ctx.db.get(loan.toolId);
        const borrower = await ctx.db.get(loan.borrowerId);
        const lender = await ctx.db.get(loan.lenderId);
        return {
          _id: loan._id,
          _creationTime: loan._creationTime,
          toolName: tool?.name ?? "Removed tool",
          borrowerName: borrower?.name ?? "A neighbour",
          lenderName: lender?.name ?? "A neighbour",
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
          overdue: loan.status === "approved" && loan.endDate < today(),
        };
      })
    );
  },
});

// ADMIN: people who have listed at least one tool, for the Trusted Lender control.
export const lenders = query({
  args: {},
  handler: async (ctx) => {
    if (!(await adminOrNull(ctx))) return null;

    const users = await ctx.db.query("users").take(500);
    const result = [];
    for (const user of users) {
      const listed = await ctx.db
        .query("tools")
        .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
        .collect();
      if (listed.length === 0) continue;
      // Name and status only: an admin doesn't need anyone's email here.
      result.push({
        _id: user._id,
        name: user.name,
        trustedLender: user.trustedLender,
        toolCount: listed.length,
      });
    }
    return result;
  },
});

// ADMIN: give or remove the Trusted Lender badge.
export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  handler: async (ctx, { userId, trusted }) => {
    await requireAdmin(ctx);
    const user = await ctx.db.get(userId);
    if (!user) throw new ConvexError("That person no longer exists.");
    await ctx.db.patch(userId, { trustedLender: trusted });
  },
});