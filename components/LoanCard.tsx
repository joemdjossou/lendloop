"use client";

import type { ReactNode } from "react";
import ActivityLog from "@/components/ActivityLog";
import StatusBadge from "@/components/StatusBadge";
import TrustedBadge from "@/components/TrustedBadge";
import type { Id } from "@/convex/_generated/dataModel";
import { formatDate } from "@/lib/format";

export type LoanView = {
  _id: Id<"loans">;
  toolName: string;
  startDate: string;
  endDate: string;
  status: string;
  overdue: boolean;
  lender: { name: string; trustedLender: boolean } | null;
  borrower: { name: string } | null;
};

export default function LoanCard({
  loan,
  perspective,
  actions,
}: {
  loan: LoanView;
  perspective: "borrower" | "lender";
  actions?: ReactNode;
}) {
  return (
    <div className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-medium">{loan.toolName}</h3>
          <p className="text-sm text-stone-500">
            {formatDate(loan.startDate)} – {formatDate(loan.endDate)} ·{" "}
            {perspective === "borrower" ? (
              <span className="inline-flex items-center gap-1">
                from {loan.lender?.name ?? "a neighbor"} {loan.lender?.trustedLender && <TrustedBadge />}
              </span>
            ) : (
              <>to {loan.borrower?.name ?? "a neighbor"}</>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={loan.status} overdue={loan.overdue} />
          {actions}
        </div>
      </div>
      <ActivityLog loanId={loan._id} />
    </div>
  );
}
