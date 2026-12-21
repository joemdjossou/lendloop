"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import TrustedBadge from "@/components/TrustedBadge";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CATEGORIES } from "@/convex/lib/constants";
import { errorMessage } from "@/lib/errors";
import { todayIso } from "@/lib/format";

function RequestForm({ toolId, onDone }: { toolId: Id<"tools">; onDone: () => void }) {
  const request = useMutation(api.loans.requestBorrow);
  const [start, setStart] = useState(todayIso());
  const [end, setEnd] = useState(todayIso());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="mt-3 space-y-2 border-t border-stone-100 pt-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await request({ toolId, startDate: start, endDate: end });
          onDone();
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className="label">From</span>
          <input type="date" className="input" min={todayIso()} value={start} onChange={(e) => setStart(e.target.value)} required />
        </label>
        <label>
          <span className="label">Until</span>
          <input type="date" className="input" min={start} value={end} onChange={(e) => setEnd(e.target.value)} required />
        </label>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy}>
          {busy ? "Sending…" : "Send request"}
        </button>
        <button type="button" className="btn-ghost" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function BrowsePage() {
  const [category, setCategory] = useState<string>("");
  const tools = useQuery(api.tools.list, category ? { category } : {});
  const [openFor, setOpenFor] = useState<Id<"tools"> | null>(null);
  const [sent, setSent] = useState<Id<"tools"> | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Browse tools</h1>
          <p className="text-sm text-stone-500">Request a tool for the dates you need it.</p>
        </div>
        <label className="w-48">
          <span className="label">Category</span>
          <select className="input capitalize" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      {tools === undefined ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : tools.length === 0 ? (
        <p className="card text-sm text-stone-500">No tools in this category yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {tools.map((t) => (
            <li key={t._id} className="card">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-medium">{t.name}</h3>
                  <p className="text-xs capitalize text-stone-500">
                    {t.category} · {t.condition}
                  </p>
                </div>
                <span className={`chip ${t.available ? "bg-brand-50 text-brand-700" : "bg-stone-100 text-stone-500"}`}>
                  {t.available ? "available" : "on loan"}
                </span>
              </div>
              {t.description && <p className="mt-2 text-sm text-stone-600">{t.description}</p>}
              <div className="mt-3 flex items-center justify-between gap-2 text-xs text-stone-500">
                <span className="flex items-center gap-2">
                  {t.isMine ? "Your listing" : `Lent by ${t.owner?.name ?? "a neighbor"}`}
                  {t.owner?.trustedLender && <TrustedBadge />}
                </span>
                {!t.isMine && t.available && openFor !== t._id && (
                  <button className="btn-primary" onClick={() => setOpenFor(t._id)}>
                    {sent === t._id ? "Requested ✓" : "Request"}
                  </button>
                )}
              </div>
              {openFor === t._id && (
                <RequestForm
                  toolId={t._id}
                  onDone={() => {
                    setOpenFor(null);
                    setSent(t._id);
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
