"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import LoanCard from "@/components/LoanCard";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorMessage } from "@/lib/errors";

export default function IncomingPage() {
  const loans = useQuery(api.loans.incoming);
  const respond = useMutation(api.loans.respond);
  const markReturned = useMutation(api.loans.markReturned);
  const [busy, setBusy] = useState<Id<"loans"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(id: Id<"loans">, fn: () => Promise<unknown>) {
    setBusy(id);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Incoming requests</h1>
      <p className="text-sm text-stone-500">Requests for your tools, and loans you&apos;re waiting to get back.</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {loans === undefined ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="card text-sm text-stone-500">No requests for your tools yet.</p>
      ) : (
        loans.map((l) => (
          <LoanCard
            key={l._id}
            loan={l}
            perspective="lender"
            actions={
              <>
                {l.status === "requested" && (
                  <>
                    <button
                      className="btn-primary"
                      disabled={busy === l._id}
                      onClick={() => run(l._id, () => respond({ loanId: l._id, decision: "approved" }))}
                    >
                      Approve
                    </button>
                    <button
                      className="btn-ghost"
                      disabled={busy === l._id}
                      onClick={() => run(l._id, () => respond({ loanId: l._id, decision: "declined" }))}
                    >
                      Decline
                    </button>
                  </>
                )}
                {l.status === "approved" && (
                  <button
                    className="btn-primary"
                    disabled={busy === l._id}
                    onClick={() => run(l._id, () => markReturned({ loanId: l._id }))}
                  >
                    Mark returned
                  </button>
                )}
              </>
            }
          />
        ))
      )}
    </div>
  );
}
