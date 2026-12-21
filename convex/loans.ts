import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { requireUser, getCurrentUser } from "./lib/auth";
import { LIMITS } from "./lib/constants";
import { daysBetween, isIsoDate, todayUtc } from "./lib/dates";
import { enqueueRequestNotification } from "./lib/events";

async function present(ctx: QueryCtx, loan: Doc<"loans">, viewerId: Doc<"users">["_id"]) {
  const [lender, borrower] = await Promise.all([ctx.db.get(loan.lenderId), ctx.db.get(loan.borrowerId)]);
  const today = todayUtc();
  return {
    _id: loan._id,
    toolId: loan.toolId,
    toolName: loan.toolName,
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    overdue: loan.status === "approved" && loan.endDate < today,
    lender: lender ? { name: lender.name, trustedLender: lender.trustedLender } : null,
    borrower: borrower ? { name: borrower.name } : null,
    iAmLender: loan.lenderId === viewerId,
    iAmBorrower: loan.borrowerId === viewerId,
    _creationTime: loan._creationTime,
  };
}

export const requestBorrow = mutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string() },
  handler: async (ctx, { toolId, startDate, endDate }) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool) throw new ConvexError("Tool not found");
    if (tool.ownerId === me._id) throw new ConvexError("You can't borrow your own tool");
    if (!tool.available) throw new ConvexError("This tool is currently on loan");
    if (!isIsoDate(startDate) || !isIsoDate(endDate)) throw new ConvexError("Invalid dates");
    if (startDate < todayUtc()) throw new ConvexError("Start date can't be in the past");
    if (endDate < startDate) throw new ConvexError("End date must be on or after start date");
    if (daysBetween(startDate, endDate) + 1 > LIMITS.maxLoanDays) {
      throw new ConvexError(`Loans are limited to ${LIMITS.maxLoanDays} days`);
    }

    const mine = await ctx.db.query("loans").withIndex("by_borrower", (q) => q.eq("borrowerId", me._id)).collect();
    if (mine.some((l) => l.toolId === toolId && l.status === "requested")) {
      throw new ConvexError("You already have a pending request for this tool");
    }
    if (mine.filter((l) => l.status === "requested").length >= LIMITS.maxOpenRequestsPerUser) {
      throw new ConvexError("Too many open requests");
    }

    const loanId = await ctx.db.insert("loans", {
      toolId,
      toolName: tool.name,
      lenderId: tool.ownerId,
      borrowerId: me._id,
      startDate,
      endDate,
      status: "requested",
    });
    await enqueueRequestNotification(ctx, (await ctx.db.get(loanId))!, "request.created");
    return loanId;
  },
});

/** Only the tool's owner can approve or decline. */
export const respond = mutation({
  args: { loanId: v.id("loans"), decision: v.union(v.literal("approved"), v.literal("declined")) },
  handler: async (ctx, { loanId, decision }) => {
    const me = await requireUser(ctx);
    const loan = await ctx.db.get(loanId);
    if (!loan) throw new ConvexError("Request not found");
    if (loan.lenderId !== me._id) throw new ConvexError("Only the lender can respond");
    if (loan.status !== "requested") throw new ConvexError("This request was already handled");

    if (decision === "approved") {
      const tool = await ctx.db.get(loan.toolId);
      if (!tool || !tool.available) throw new ConvexError("Tool is no longer available");
      await ctx.db.patch(tool._id, { available: false });
    }
    await ctx.db.patch(loanId, { status: decision, decidedAt: Date.now() });
    await enqueueRequestNotification(
      ctx,
      (await ctx.db.get(loanId))!,
      decision === "approved" ? "request.approved" : "request.declined",
    );
  },
});

/** Borrower withdraws a pending request. */
export const cancel = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    const loan = await ctx.db.get(loanId);
    if (!loan) throw new ConvexError("Request not found");
    if (loan.borrowerId !== me._id) throw new ConvexError("Only the borrower can cancel");
    if (loan.status !== "requested") throw new ConvexError("Only pending requests can be cancelled");
    await ctx.db.patch(loanId, { status: "cancelled", decidedAt: Date.now() });
    await enqueueRequestNotification(ctx, (await ctx.db.get(loanId))!, "request.cancelled");
  },
});

/** The lender confirms the tool came back. */
export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    const loan = await ctx.db.get(loanId);
    if (!loan) throw new ConvexError("Loan not found");
    if (loan.lenderId !== me._id) throw new ConvexError("Only the lender can mark a loan returned");
    if (loan.status !== "approved") throw new ConvexError("Only active loans can be returned");
    await ctx.db.patch(loanId, { status: "returned", returnedAt: Date.now() });
    const tool = await ctx.db.get(loan.toolId);
    if (tool) await ctx.db.patch(tool._id, { available: true });
    await enqueueRequestNotification(ctx, (await ctx.db.get(loanId))!, "loan.returned");
  },
});

export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me) return [];
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", me._id))
      .order("desc")
      .take(100);
    return await Promise.all(loans.map((l) => present(ctx, l, me._id)));
  },
});

export const incoming = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me) return [];
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", me._id))
      .order("desc")
      .take(100);
    return await Promise.all(loans.map((l) => present(ctx, l, me._id)));
  },
});

/** Automation history for one loan, visible to its borrower, lender, or an admin. */
export const activity = query({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await getCurrentUser(ctx);
    const loan = await ctx.db.get(loanId);
    if (!me || !loan) return [];
    if (loan.borrowerId !== me._id && loan.lenderId !== me._id && me.role !== "admin") return [];
    const events = await ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", loanId))
      .order("desc")
      .take(20);
    return events.map((e) => ({
      _id: e._id,
      kind: e.kind,
      eventType: e.eventType,
      status: e.status,
      attempts: e.attempts,
      updatedAt: e.updatedAt,
    }));
  },
});

