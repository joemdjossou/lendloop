"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { timeAgo } from "@/lib/format";

const describe: Record<string, string> = {
  "request.created": "Lender notified of request",
  "request.approved": "Borrower notified of approval",
  "request.declined": "Borrower notified of decline",
  "request.cancelled": "Lender notified of cancellation",
  "loan.returned": "Borrower notified of return",
  "loan.overdue": "Overdue reminder",
};

const tone: Record<string, string> = {
  delivered: "text-brand-700",
  sent: "text-brand-700",
  pending: "text-amber-700",
  failed: "text-red-700",
  skipped: "text-stone-500",
};

/** Recent automation activity for a loan, e.g. "Overdue reminder · sent · 2 days ago". */
export default function ActivityLog({ loanId }: { loanId: Id<"loans"> }) {
  const events = useQuery(api.loans.activity, { loanId });
  if (!events || events.length === 0) return null;
  return (
    <ul className="mt-3 space-y-1 border-t border-stone-100 pt-2 text-xs text-stone-500">
      {events.slice(0, 4).map((e) => (
        <li key={e._id}>
          {describe[e.eventType] ?? e.eventType} ·{" "}
          <span className={tone[e.status] ?? ""}>
            {e.status}
            {e.status === "pending" && e.attempts > 0 ? ` (retry ${e.attempts})` : ""}
          </span>{" "}
          · {timeAgo(e.updatedAt)}
        </li>
      ))}
    </ul>
  );
}
