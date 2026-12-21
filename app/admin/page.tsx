"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import StatusBadge from "@/components/StatusBadge";
import TrustedBadge from "@/components/TrustedBadge";
import { api } from "@/convex/_generated/api";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";

export default function AdminPage() {
  const loans = useQuery(api.admin.allLoans);
  const users = useQuery(api.admin.lenders);
  const tools = useQuery(api.tools.list, {});
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const removeTool = useMutation(api.tools.remove);
  const [error, setError] = useState<string | null>(null);

  if (loans === null || users === null) {
    return <p className="card text-sm text-stone-500">This page is for admins.</p>;
  }

  const guard = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Admin</h1>
      {error && <p className="text-sm text-red-600">{error}</p>}

      <section>
        <h2 className="mb-2 font-semibold">All loans</h2>
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-left text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-2">Tool</th>
                <th className="px-4 py-2">Lender</th>
                <th className="px-4 py-2">Borrower</th>
                <th className="px-4 py-2">Dates</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {(loans ?? []).map((l) => (
                <tr key={l._id} className="border-t border-stone-100">
                  <td className="px-4 py-2 font-medium">{l.toolName}</td>
                  <td className="px-4 py-2">{l.lender?.name}</td>
                  <td className="px-4 py-2">{l.borrower?.name}</td>
                  <td className="px-4 py-2 text-stone-500">
                    {formatDate(l.startDate)} – {formatDate(l.endDate)}
                  </td>
                  <td className="px-4 py-2">
                    <StatusBadge status={l.status} overdue={l.overdue} />
                  </td>
                </tr>
              ))}
              {loans?.length === 0 && (
                <tr>
                  <td className="px-4 py-3 text-stone-500" colSpan={5}>
                    No loans yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-2 font-semibold">Lenders</h2>
          <ul className="card divide-y divide-stone-100 p-0">
            {(users ?? []).map((u) => (
              <li key={u._id} className="flex items-center justify-between px-4 py-2 text-sm">
                <span className="flex items-center gap-2">
                  {u.name} {u.role === "admin" && <span className="chip bg-stone-100">admin</span>}
                  {u.trustedLender && <TrustedBadge />}
                </span>
                <button className="btn-ghost" onClick={() => guard(() => setTrusted({ userId: u._id, trusted: !u.trustedLender }))}>
                  {u.trustedLender ? "Remove trust" : "Mark trusted"}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">Listings</h2>
          <ul className="card divide-y divide-stone-100 p-0">
            {(tools ?? []).map((t) => (
              <li key={t._id} className="flex items-center justify-between px-4 py-2 text-sm">
                <span>
                  {t.name} <span className="text-stone-500">· {t.owner?.name}</span>
                </span>
                <button
                  className="btn-danger"
                  onClick={() => window.confirm(`Remove “${t.name}”?`) && guard(() => removeTool({ toolId: t._id }))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
