"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import ToolForm from "@/components/ToolForm";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorMessage } from "@/lib/errors";

export default function MyListingsPage() {
  const tools = useQuery(api.tools.myListings);
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const remove = useMutation(api.tools.remove);
  const [editing, setEditing] = useState<Id<"tools"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      <section className="card h-fit">
        <h2 className="mb-3 font-semibold">List a tool</h2>
        <ToolForm submitLabel="Add listing" onSubmit={(v) => create(v)} />
      </section>
      <section className="space-y-3">
        <h1 className="text-2xl font-semibold">My listings</h1>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {tools === undefined ? (
          <p className="text-sm text-stone-500">Loading…</p>
        ) : tools.length === 0 ? (
          <p className="card text-sm text-stone-500">You haven&apos;t listed anything yet.</p>
        ) : (
          tools.map((t) => (
            <div key={t._id} className="card">
              {editing === t._id ? (
                <ToolForm
                  initial={{ name: t.name, category: t.category, condition: t.condition, description: t.description }}
                  submitLabel="Save"
                  onSubmit={async (v) => {
                    await update({ toolId: t._id, ...v });
                    setEditing(null);
                  }}
                  onCancel={() => setEditing(null)}
                />
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-medium">{t.name}</h3>
                    <p className="text-xs capitalize text-stone-500">
                      {t.category} · {t.condition} · {t.available ? "available" : "on loan"}
                    </p>
                    {t.description && <p className="mt-1 text-sm text-stone-600">{t.description}</p>}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button className="btn-ghost" onClick={() => setEditing(t._id)}>
                      Edit
                    </button>
                    <button
                      className="btn-danger"
                      onClick={async () => {
                        if (!window.confirm(`Delete “${t.name}”?`)) return;
                        setError(null);
                        try {
                          await remove({ toolId: t._id });
                        } catch (e) {
                          setError(errorMessage(e));
                        }
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
