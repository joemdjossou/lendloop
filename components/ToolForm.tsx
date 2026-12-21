"use client";

import { useState } from "react";
import { CATEGORIES, CONDITIONS, LIMITS } from "@/convex/lib/constants";
import { errorMessage } from "@/lib/errors";

export type ToolValues = { name: string; category: string; condition: string; description: string };

export default function ToolForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: ToolValues;
  submitLabel: string;
  onSubmit: (v: ToolValues) => Promise<unknown>;
  onCancel?: () => void;
}) {
  const [v, setV] = useState<ToolValues>(
    initial ?? { name: "", category: CATEGORIES[0], condition: "good", description: "" },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await onSubmit(v);
          if (!initial) setV({ name: "", category: CATEGORIES[0], condition: "good", description: "" });
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="block">
        <span className="label">Name</span>
        <input
          className="input"
          value={v.name}
          maxLength={LIMITS.toolName}
          placeholder="Cordless drill"
          onChange={(e) => setV({ ...v, name: e.target.value })}
          required
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="label">Category</span>
          <select className="input capitalize" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Condition</span>
          <select className="input capitalize" value={v.condition} onChange={(e) => setV({ ...v, condition: e.target.value })}>
            {CONDITIONS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        <span className="label">Short description</span>
        <textarea
          className="input"
          rows={2}
          maxLength={LIMITS.description}
          placeholder="Comes with two batteries and a bit set."
          value={v.description}
          onChange={(e) => setV({ ...v, description: e.target.value })}
        />
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
