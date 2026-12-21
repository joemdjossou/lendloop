import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

export type RequestEventType =
  | "request.created"
  | "request.approved"
  | "request.declined"
  | "request.cancelled"
  | "loan.returned";

/**
 * Records a request-notification event and schedules its delivery to n8n.
 * Runs inside the same transaction as the status change, so an event is
 * queued if and only if the change commits (transactional outbox).
 * The idempotency key makes repeated calls for the same transition a no-op.
 */
export async function enqueueRequestNotification(
  ctx: MutationCtx,
  loan: Doc<"loans">,
  eventType: RequestEventType,
): Promise<Id<"automationEvents"> | null> {
  const idempotencyKey = `${eventType}:${loan._id}`;
  const existing = await ctx.db
    .query("automationEvents")
    .withIndex("by_idempotency_key", (q) => q.eq("idempotencyKey", idempotencyKey))
    .unique();
  if (existing) return null;

  const eventId = await ctx.db.insert("automationEvents", {
    loanId: loan._id,
    kind: "request_notification",
    eventType,
    idempotencyKey,
    status: "pending",
    attempts: 0,
    updatedAt: Date.now(),
  });
  await ctx.scheduler.runAfter(0, internal.notifications.deliver, { eventId });
  return eventId;
}
