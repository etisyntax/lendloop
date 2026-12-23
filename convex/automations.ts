import {
  internalAction,
  internalMutation,
  internalQuery,
  MutationCtx,
  QueryCtx,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { Doc, Id } from "./_generated/dataModel";
import { v, type Infer } from "convex/values";
import { signMessage } from "./signing";

const MAX_TRIES = 4;
const FIRST_RETRY_MS = 30_000; // then 2 minutes, then 8 minutes
const REMINDER_LIMIT = 100; // most reminders handed out in one run

export const loanEventValidator = v.union(
  v.literal("requested"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("returned")
);

type LoanEvent = Infer<typeof loanEventValidator>;

const kindValidator = v.union(v.literal("request-notification"), v.literal("overdue-reminder"));

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

const firstName = (name: string) => name.split(" ")[0];

// The sample neighbours use example.com, which can't receive email.
function canReceiveEmail(user: Doc<"users"> | null): user is Doc<"users"> {
  return user !== null && user.email !== "" && !user.email.endsWith("@example.com");
}

async function findEvent(ctx: QueryCtx | MutationCtx, key: string) {
  return await ctx.db
    .query("automationEvents")
    .withIndex("by_idempotency_key", (q) => q.eq("idempotencyKey", key))
    .unique();
}

// Reserves a message before it is sent. Only one run can hold a key, which is
// what stops the same email going out twice.
async function reserve(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  kind: "request-notification" | "overdue-reminder",
  key: string,
  runId: string
): Promise<boolean> {
  const event = await findEvent(ctx, key);
  if (!event) {
    await ctx.db.insert("automationEvents", {
      loanId,
      kind,
      outcome: "claimed",
      idempotencyKey: key,
      runId,
      tries: 1,
      updatedAt: Date.now(),
    });
    return true;
  }
  if (event.outcome === "failed") {
    await ctx.db.patch(event._id, {
      outcome: "claimed",
      runId,
      tries: event.tries + 1,
      updatedAt: Date.now(),
      detail: undefined,
    });
    return true;
  }
  // The same run asking again (its first answer got lost) gets the same yes
  return event.outcome === "claimed" && event.runId === runId;
}

// ---------- LendLoop tells n8n that something happened ----------

// Only what the email needs. The pick up note stays in the app.
export const notification = internalQuery({
  args: { loanId: v.id("loans"), event: loanEventValidator },
  handler: async (ctx, { loanId, event }) => {
    const loan = await ctx.db.get(loanId);
    if (!loan) return null;
    const tool = await ctx.db.get(loan.toolId);
    const lender = await ctx.db.get(loan.lenderId);
    const borrower = await ctx.db.get(loan.borrowerId);

    const forLender = event === "requested" || event === "cancelled";
    const receiver = forLender ? lender : borrower;
    const other = forLender ? borrower : lender;
    if (!canReceiveEmail(receiver)) return null;

    return {
      event,
      loanId,
      key: `${event}:${loanId}`,
      email: receiver.email,
      firstName: firstName(receiver.name),
      otherName: other?.name ?? "A neighbour",
      toolName: tool?.name ?? "the tool",
      startDate: loan.startDate,
      endDate: loan.endDate,
    };
  },
});

// Runs just after the loan is saved, so a slow or broken n8n never blocks anyone.
export const notify = internalAction({
  args: { loanId: v.id("loans"), event: loanEventValidator, attempt: v.optional(v.number()) },
  handler: async (ctx, { loanId, event, attempt = 1 }) => {
    const url = process.env.N8N_WEBHOOK_URL;
    const secret = process.env.AUTOMATION_SECRET;
    if (!url || !secret) return; // automations are switched off

    const message = await ctx.runQuery(internal.automations.notification, { loanId, event });
    if (!message) return;

    const body = JSON.stringify(message);
    const timestamp = String(Math.floor(Date.now() / 1000));
    let problem = "";
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-LendLoop-Timestamp": timestamp,
          "X-LendLoop-Signature": await signMessage(secret, timestamp, body),
        },
        body,
      });
      if (response.ok) return;
      problem = `n8n answered ${response.status}`;
    } catch {
      problem = "n8n could not be reached";
    }

    if (attempt < MAX_TRIES) {
      await ctx.scheduler.runAfter(
        FIRST_RETRY_MS * 4 ** (attempt - 1),
        internal.automations.notify,
        { loanId, event, attempt: attempt + 1 }
      );
    } else {
      await ctx.runMutation(internal.automations.giveUp, { loanId, key: message.key, problem });
    }
  },
});

export const giveUp = internalMutation({
  args: { loanId: v.id("loans"), key: v.string(), problem: v.string() },
  handler: async (ctx, { loanId, key, problem }) => {
    // n8n may have received it after all and already be handling it
    if (await findEvent(ctx, key)) return;
    await ctx.db.insert("automationEvents", {
      loanId,
      kind: "request-notification",
      outcome: "failed",
      idempotencyKey: key,
      tries: MAX_TRIES,
      updatedAt: Date.now(),
      detail: problem,
    });
  },
});

// ---------- n8n talks back to LendLoop (see http.ts) ----------

// "May I send this one?"
export const claim = internalMutation({
  args: { loanId: v.id("loans"), key: v.string(), kind: kindValidator, runId: v.string() },
  handler: async (ctx, { loanId, key, kind, runId }) => {
    return { claimed: await reserve(ctx, loanId, kind, key, runId) };
  },
});

// "Who is late today?" Each late loan is handed out once a day.
export const claimOverdue = internalMutation({
  args: { runId: v.string() },
  handler: async (ctx, { runId }) => {
    const date = today();
    const late = await ctx.db
      .query("loans")
      .withIndex("by_status_and_end", (q) => q.eq("status", "approved").lt("endDate", date))
      .collect();

    const loans = [];
    for (const loan of late) {
      if (loans.length === REMINDER_LIMIT) break;
      const borrower = await ctx.db.get(loan.borrowerId);
      if (!canReceiveEmail(borrower)) continue;

      const key = `overdue:${loan._id}:${date}`;
      if (!(await reserve(ctx, loan._id, "overdue-reminder", key, runId))) continue;

      const tool = await ctx.db.get(loan.toolId);
      const lender = await ctx.db.get(loan.lenderId);
      loans.push({
        loanId: loan._id,
        key,
        email: borrower.email,
        firstName: firstName(borrower.name),
        otherName: lender?.name ?? "your neighbour",
        toolName: tool?.name ?? "the tool",
        endDate: loan.endDate,
        daysLate: Math.round((Date.parse(date) - Date.parse(loan.endDate)) / 86_400_000),
      });
    }
    return { loans };
  },
});

// "It was sent" or "it failed". Hearing the same report twice changes nothing.
export const report = internalMutation({
  args: {
    key: v.string(),
    runId: v.string(),
    outcome: v.union(v.literal("sent"), v.literal("failed")),
    detail: v.optional(v.string()),
  },
  handler: async (ctx, { key, runId, outcome, detail }) => {
    const event = await findEvent(ctx, key);
    if (!event || event.outcome !== "claimed" || event.runId !== runId) return { saved: false };

    await ctx.db.patch(event._id, {
      outcome,
      detail: detail?.slice(0, 200),
      updatedAt: Date.now(),
    });

    // Late reminders are picked up by the next run. Notifications need a nudge.
    if (outcome === "failed" && event.kind === "request-notification" && event.tries < MAX_TRIES) {
      await ctx.scheduler.runAfter(
        FIRST_RETRY_MS * 4 ** (event.tries - 1),
        internal.automations.notify,
        // Keys look like "approved:<loan id>"
        { loanId: event.loanId, event: key.split(":")[0] as LoanEvent }
      );
    }
    return { saved: true };
  },
});