"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import LoanCard from "@/components/LoanCard";
import { api } from "@/convex/_generated/api";
import { errorMessage } from "@/lib/errors";

export default function MyRequestsPage() {
  const loans = useQuery(api.loans.myRequests);
  const cancel = useMutation(api.loans.cancel);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">My requests</h1>
      <p className="text-sm text-stone-500">Tools you&apos;ve asked to borrow, and loans you have out.</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {loans === undefined ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="card text-sm text-stone-500">No requests yet. Find something on the Browse page.</p>
      ) : (
        loans.map((l) => (
          <LoanCard
            key={l._id}
            loan={l}
            perspective="borrower"
            actions={
              l.status === "requested" && (
                <button
                  className="btn-ghost"
                  onClick={async () => {
                    setError(null);
                    try {
                      await cancel({ loanId: l._id });
                    } catch (e) {
                      setError(errorMessage(e));
                    }
                  }}
                >
                  Withdraw
                </button>
              )
            }
          />
        ))
      )}
    </div>
  );
}
