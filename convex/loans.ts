import { mutation, query, QueryCtx, MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { v, ConvexError } from "convex/values";
import { Doc, Id } from "./_generated/dataModel";
import { requireUser, getCurrentUser } from "./users";

type Ctx = QueryCtx | MutationCtx;

const MAX_LOAN_DAYS = 30;
const PICKUP_NOTE_MAX = 300;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Today's date as "YYYY-MM-DD" (UTC), matching how loan dates are stored.
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

// Reject anything that isn't a real calendar date in our format.
function checkDate(value: string, field: string): string {
  if (!DATE_PATTERN.test(value)) throw new ConvexError(`${field} must be a valid date.`);
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new ConvexError(`${field} must be a valid date.`);
  }
  return value;
}

function daysBetween(start: string, end: string): number {
  const ms = new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime();
  return Math.round(ms / 86_400_000);
}

// Two date ranges overlap if each one starts before the other ends.
function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

// Does this tool already have an approved loan clashing with these dates?
async function clashesWithApprovedLoan(
  ctx: Ctx,
  toolId: Id<"tools">,
  startDate: string,
  endDate: string,
  ignoreLoanId?: Id<"loans">
): Promise<boolean> {
  const loans = await ctx.db
    .query("loans")
    .withIndex("by_tool", (q) => q.eq("toolId", toolId))
    .collect();
  return loans.some(
    (loan) =>
      loan._id !== ignoreLoanId &&
      loan.status === "approved" &&
      overlaps(startDate, endDate, loan.startDate, loan.endDate)
  );
}

// Load a loan and make sure the caller is allowed to act on it.
async function loadLoanFor(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  me: Doc<"users">,
  as: "lender" | "borrower"
): Promise<Doc<"loans">> {
  const loan = await ctx.db.get(loanId);
  if (!loan) throw new ConvexError("That request no longer exists.");
  const allowed = as === "lender" ? loan.lenderId === me._id : loan.borrowerId === me._id;
  if (!allowed) throw new ConvexError("You can't act on this request.");
  return loan;
}

// Ask n8n to email the other person. It is scheduled as part of the same
// transaction, so it only happens if the change itself is saved.
async function notifyOther(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  event: "requested" | "approved" | "declined" | "cancelled" | "returned"
) {
  await ctx.scheduler.runAfter(0, internal.automations.notify, { loanId, event });
}

// Turn a raw loan into what a page needs. Only ever called for one of the
// two people on the loan, so the pick up note stays between them.
async function describeLoan(ctx: Ctx, loan: Doc<"loans">, otherPartyId: Id<"users">) {
  const tool = await ctx.db.get(loan.toolId);
  const other = await ctx.db.get(otherPartyId);
  const events = await ctx.db
    .query("automationEvents")
    .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
    .collect();
  return {
    _id: loan._id,
    _creationTime: loan._creationTime,
    toolName: tool?.name ?? "Removed tool",
    toolCategory: tool?.category ?? null,
    otherPartyName: other?.name ?? "A neighbour",
    otherPartyTrusted: other?.trustedLender ?? false,
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    pickupNote: loan.pickupNote,
    returnedAt: loan.returnedAt,
    overdue: loan.status === "approved" && loan.endDate < today(),
    // What the automations did. No email addresses or error details.
    activity: events
      .filter((event) => event.outcome !== "claimed")
      .map(({ _id, idempotencyKey, outcome, updatedAt }) => ({
        _id,
        // Keys look like "approved:<loan id>", so the first part says which email it was
        email: idempotencyKey.split(":")[0],
        outcome,
        updatedAt,
      })),
  };
}

// BORROWER: ask to borrow someone else's tool for a date range.
export const requestBorrow = mutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string() },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new ConvexError("That tool no longer exists.");
    if (tool.ownerId === me._id) throw new ConvexError("You can't borrow your own tool.");

    const startDate = checkDate(args.startDate, "Start date");
    const endDate = checkDate(args.endDate, "End date");
    if (startDate < today()) throw new ConvexError("Start date can't be in the past.");
    if (endDate < startDate) throw new ConvexError("End date must be on or after the start date.");
    if (daysBetween(startDate, endDate) > MAX_LOAN_DAYS) {
      throw new ConvexError(`Loans can be at most ${MAX_LOAN_DAYS} days.`);
    }

    // Stops double taps and repeat requests creating duplicates.
    const mine = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", me._id))
      .collect();
    if (mine.some((loan) => loan.toolId === args.toolId && loan.status === "pending")) {
      throw new ConvexError("You already have a pending request for this tool.");
    }

    if (await clashesWithApprovedLoan(ctx, args.toolId, startDate, endDate)) {
      throw new ConvexError("This tool is already lent out for some of those dates.");
    }

    const loanId = await ctx.db.insert("loans", {
      toolId: args.toolId,
      borrowerId: me._id,
      lenderId: tool.ownerId, // taken from the tool, never from the request
      startDate,
      endDate,
      status: "pending",
    });
    await notifyOther(ctx, loanId, "requested");
    return loanId;
  },
});

// LENDER: approve a pending request on your own tool, and say where to collect it.
export const approve = mutation({
  args: { loanId: v.id("loans"), pickupNote: v.string() },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const loan = await loadLoanFor(ctx, args.loanId, me, "lender");
    if (loan.status !== "pending") throw new ConvexError("Only pending requests can be approved.");

    const pickupNote = args.pickupNote.trim();
    if (!pickupNote) throw new ConvexError("Say where and when they can pick it up.");
    if (pickupNote.length > PICKUP_NOTE_MAX) {
      throw new ConvexError(`The pick up note must be ${PICKUP_NOTE_MAX} characters or fewer.`);
    }

    if (await clashesWithApprovedLoan(ctx, loan.toolId, loan.startDate, loan.endDate, loan._id)) {
      throw new ConvexError("You've already approved another loan for those dates.");
    }
    await ctx.db.patch(loan._id, { status: "approved", pickupNote });
    await notifyOther(ctx, loan._id, "approved");
  },
});

// LENDER: decline a pending request on your own tool.
export const decline = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    const loan = await loadLoanFor(ctx, loanId, me, "lender");
    if (loan.status !== "pending") throw new ConvexError("Only pending requests can be declined.");
    await ctx.db.patch(loanId, { status: "declined" });
    await notifyOther(ctx, loanId, "declined");
  },
});

// BORROWER: withdraw your own request while it's still pending.
export const cancel = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    const loan = await loadLoanFor(ctx, loanId, me, "borrower");
    if (loan.status !== "pending") throw new ConvexError("Only pending requests can be cancelled.");
    await ctx.db.patch(loanId, { status: "cancelled" });
    await notifyOther(ctx, loanId, "cancelled");
  },
});

// LENDER: confirm the tool came back.
export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    const loan = await loadLoanFor(ctx, loanId, me, "lender");
    if (loan.status !== "approved") throw new ConvexError("Only active loans can be marked returned.");
    // The note may hold an address. Nobody needs it now, so we don't keep it.
    await ctx.db.patch(loanId, {
      status: "returned",
      returnedAt: Date.now(),
      pickupNote: undefined,
    });
    await notifyOther(ctx, loanId, "returned");
  },
});

// "My requests": loans where I'm the borrower.
export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me) return null;
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", me._id))
      .order("desc")
      .collect();
    return await Promise.all(loans.map((loan) => describeLoan(ctx, loan, loan.lenderId)));
  },
});

// "Incoming requests": loans on my tools.
export const incomingRequests = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me) return null;
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", me._id))
      .order("desc")
      .collect();
    return await Promise.all(loans.map((loan) => describeLoan(ctx, loan, loan.borrowerId)));
  },
});