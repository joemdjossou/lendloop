"use client";

import { Show, SignInButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";

export default function Home() {
  const tools = useQuery(api.tools.listPublic);
  return (
    <div className="space-y-10">
      <section className="rounded-2xl bg-gradient-to-br from-brand-600 to-brand-700 px-6 py-12 text-white sm:px-10">
        <p className="text-sm font-medium uppercase tracking-widest text-brand-100">LendLoop</p>
        <h1 className="mt-2 max-w-xl text-3xl font-semibold sm:text-4xl">
          Borrow what you need. Lend what you don&apos;t.
        </h1>
        <p className="mt-3 max-w-lg text-brand-100">
          A neighborhood board for sharing drills, ladders, tents and stand mixers instead of buying them twice.
        </p>
        <div className="mt-6">
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button className="btn bg-white px-4 py-2 text-brand-700 hover:bg-brand-50">Sign in to lend or borrow</button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <Link href="/tools" className="btn bg-white px-4 py-2 text-brand-700 hover:bg-brand-50">
              Browse tools
            </Link>
          </Show>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Available right now</h2>
        {tools === undefined ? (
          <p className="text-sm text-stone-500">Loading…</p>
        ) : tools.length === 0 ? (
          <p className="card text-sm text-stone-500">No tools listed yet. Be the first to lend one.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tools.map((t) => (
              <li key={t._id} className="card flex items-center justify-between">
                <span className="font-medium">{t.name}</span>
                <span className="chip bg-stone-100 capitalize text-stone-600">{t.category}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
