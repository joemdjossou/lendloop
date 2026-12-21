import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { daysBetween, isIsoDate, todayUtc } from "./lib/dates";

/**
 * Active loans past their end date that have not already had a successful
 * reminder today. Excluding already-reminded loans means a re-run of the
 * daily workflow does not message anyone twice.
 */
export const overdueLoans = internalQuery({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_status_end", (q) => q.eq("status", "approved").lt("endDate", today))
      .take(500);
    const out = [];
    for (const loan of loans) {
      const key = `overdue:${loan._id}:${today}`;
      const prior = await ctx.db
        .query("automationEvents")
        .withIndex("by_idempotency_key", (q) => q.eq("idempotencyKey", key))
        .unique();
      if (prior?.status === "sent") continue;
      const borrower = await ctx.db.get(loan.borrowerId);
      if (!borrower?.email) continue;
      out.push({
        loanId: loan._id,
        toolName: loan.toolName,
        endDate: loan.endDate,
        daysOverdue: daysBetween(loan.endDate, today),
        reminderDate: today,
        idempotencyKey: key,
        borrower: { name: borrower.name, email: borrower.email },
      });
    }
    return out;
  },
});

/**
 * Idempotent write-back from n8n. One record per (loan, day); a retried
 * call updates the same record instead of inserting a duplicate, and a
 * "sent" status is never downgraded by a late "failed" retry.
 */
export const recordReminder = internalMutation({
  args: {
    loanId: v.string(),
    reminderDate: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
    error: v.optional(v.string()),
  },
  handler: async (ctx, { loanId, reminderDate, status, error }) => {
    const id = ctx.db.normalizeId("loans", loanId);
    if (!id) throw new ConvexError("Unknown loan");
    const loan = await ctx.db.get(id);
    if (!loan) throw new ConvexError("Unknown loan");
    if (!isIsoDate(reminderDate) || reminderDate > todayUtc()) throw new ConvexError("Invalid reminderDate");

    const idempotencyKey = `overdue:${id}:${reminderDate}`;
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_idempotency_key", (q) => q.eq("idempotencyKey", idempotencyKey))
      .unique();

    if (existing) {
      if (existing.status === "sent") return { duplicate: true, status: "sent" as const };
      await ctx.db.patch(existing._id, {
        status,
        attempts: existing.attempts + 1,
        lastError: error?.slice(0, 300),
        updatedAt: Date.now(),
      });
      return { duplicate: true, status };
    }
    await ctx.db.insert("automationEvents", {
      loanId: id,
      kind: "overdue_reminder",
      eventType: "loan.overdue",
      idempotencyKey,
      status,
      attempts: 1,
      lastError: error?.slice(0, 300),
      updatedAt: Date.now(),
    });
    return { duplicate: false, status };
  },
});
