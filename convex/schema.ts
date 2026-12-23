import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Fixed lists, so bad values can never be saved.
export const roleValidator = v.union(v.literal("admin"), v.literal("user"));

export const categoryValidator = v.union(
  v.literal("power-tools"),
  v.literal("hand-tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("cleaning"),
  v.literal("other")
);

export const conditionValidator = v.union(
  v.literal("new"),
  v.literal("good"),
  v.literal("fair"),
  v.literal("worn")
);

export const loanStatusValidator = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("returned"),
  v.literal("cancelled")
);

export default defineSchema({
  users: defineTable({
    // Clerk's unique ID for this person (from the signed token)
    tokenIdentifier: v.string(),
    name: v.string(),
    email: v.string(),
    role: roleValidator,
    trustedLender: v.boolean(),
  }).index("by_token", ["tokenIdentifier"]),

  tools: defineTable({
    // Catalogue number shown on screen, e.g. "LL-014"
    code: v.string(),
    ownerId: v.id("users"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_category", ["category"]),

  loans: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    // Stored on the loan too, so "Incoming requests" is one fast lookup
    lenderId: v.id("users"),
    // Dates as "YYYY-MM-DD" text: sorts correctly and avoids timezone mix-ups
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatusValidator,
    // Where and when to collect the tool. Only the two people on the loan
    // can read it, and it is deleted when the tool comes back.
    pickupNote: v.optional(v.string()),
    returnedAt: v.optional(v.number()),
  })
    .index("by_tool", ["toolId"])
    .index("by_borrower", ["borrowerId"])
    .index("by_lender", ["lenderId"])
    // Lets the daily job find overdue loans quickly
    .index("by_status_and_end", ["status", "endDate"]),

  // One row per email n8n sends, so nothing is ever sent twice
  automationEvents: defineTable({
    loanId: v.id("loans"),
    kind: v.union(v.literal("request-notification"), v.literal("overdue-reminder")),
    // claimed: n8n is sending it right now
    outcome: v.union(v.literal("claimed"), v.literal("sent"), v.literal("failed")),
    // A unique label per email, e.g. "overdue:<loan id>:2026-12-23"
    idempotencyKey: v.string(),
    // Which n8n run is sending it
    runId: v.optional(v.string()),
    tries: v.number(),
    updatedAt: v.number(),
    detail: v.optional(v.string()),
  })
    .index("by_loan", ["loanId"])
    .index("by_idempotency_key", ["idempotencyKey"]),

  // Running counters, e.g. the last catalogue number handed out
  counters: defineTable({
    name: v.string(),
    value: v.number(),
  }).index("by_name", ["name"]),
});