import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { MAX_DELIVERY_ATTEMPTS } from "./lib/constants";
import { signRequest } from "./lib/signing";

/**
 * Builds the minimal payload n8n needs to notify one person.
 * Data minimisation: only the recipient's name and email, the tool name,
 * dates and status. No addresses, no other party's email, no descriptions.
 */
export const buildPayload = internalQuery({
  args: { eventId: v.id("automationEvents") },
  handler: async (ctx, { eventId }) => {
    const event = await ctx.db.get(eventId);
    if (!event) return null;
    const loan = await ctx.db.get(event.loanId);
    if (!loan) return null;
    // Lender hears about new/cancelled requests; borrower hears about decisions and returns.
    const notifyLender = event.eventType === "request.created" || event.eventType === "request.cancelled";
    const recipient = await ctx.db.get(notifyLender ? loan.lenderId : loan.borrowerId);
    const counterpart = await ctx.db.get(notifyLender ? loan.borrowerId : loan.lenderId);
    if (!recipient?.email) return null;
    return {
      event,
      payload: {
        eventId: event._id,
        idempotencyKey: event.idempotencyKey,
        type: event.eventType,
        occurredAt: new Date(event._creationTime).toISOString(),
        loan: {
          id: loan._id,
          toolName: loan.toolName,
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
        },
        recipient: { name: recipient.name, email: recipient.email },
        counterpartName: counterpart?.name ?? "A neighbor",
      },
    };
  },
});

export const recordAttempt = internalMutation({
  args: {
    eventId: v.id("automationEvents"),
    status: v.union(v.literal("pending"), v.literal("delivered"), v.literal("failed"), v.literal("skipped")),
    error: v.optional(v.string()),
  },
  handler: async (ctx, { eventId, status, error }) => {
    const event = await ctx.db.get(eventId);
    if (!event || event.status === "delivered") return; // never regress a delivered event
    await ctx.db.patch(eventId, {
      status,
      attempts: event.attempts + (status === "skipped" ? 0 : 1),
      lastError: error?.slice(0, 300),
      updatedAt: Date.now(),
    });
  },
});

/**
 * Delivers one request-notification event to the n8n webhook with an HMAC
 * signature. Retries with exponential backoff (2s, 4s, 8s, 16s) and marks the
 * event failed after MAX_DELIVERY_ATTEMPTS so failures are visible in the app.
 * n8n dedupes on idempotencyKey, so an at-least-once retry is safe.
 */
export const deliver = internalAction({
  args: { eventId: v.id("automationEvents") },
  handler: async (ctx, { eventId }) => {
    const built = await ctx.runQuery(internal.notifications.buildPayload, { eventId });
    if (!built || built.event.status === "delivered") return;

    const url = process.env.N8N_REQUEST_WEBHOOK_URL;
    const secret = process.env.N8N_WEBHOOK_SECRET;
    if (!url || !secret) {
      await ctx.runMutation(internal.notifications.recordAttempt, {
        eventId,
        status: "skipped",
        error: "n8n webhook not configured",
      });
      return;
    }

    const body = JSON.stringify(built.payload);
    const path = new URL(url).pathname;
    const attempt = built.event.attempts + 1;
    let error: string | undefined;
    try {
      const signature = await signRequest(secret, "POST", path, body);
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-LendLoop-Signature": signature,
          "X-LendLoop-Event-Id": built.payload.eventId,
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        await ctx.runMutation(internal.notifications.recordAttempt, { eventId, status: "delivered" });
        return;
      }
      error = `HTTP ${res.status}`;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }

    const giveUp = attempt >= MAX_DELIVERY_ATTEMPTS;
    await ctx.runMutation(internal.notifications.recordAttempt, {
      eventId,
      status: giveUp ? "failed" : "pending",
      error,
    });
    if (!giveUp) {
      await ctx.scheduler.runAfter(2 ** attempt * 1000, internal.notifications.deliver, { eventId });
    } else {
      console.error(`Webhook delivery failed permanently for event ${eventId}: ${error}`);
    }
  },
});
