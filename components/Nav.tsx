"use client";

import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/convex/_generated/api";

const links = [
  { href: "/tools", label: "Browse" },
  { href: "/my/listings", label: "My listings" },
  { href: "/my/requests", label: "My requests" },
  { href: "/my/incoming", label: "Incoming" },
];

export default function Nav() {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const all = me?.role === "admin" ? [...links, { href: "/admin", label: "Admin" }] : links;
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold text-stone-900">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-600 text-sm text-white">L</span>
          LendLoop
        </Link>
        <Show when="signed-in">
          <nav className="hidden gap-1 sm:flex">
            {all.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-lg px-3 py-1.5 text-sm ${
                  pathname.startsWith(l.href) ? "bg-brand-50 text-brand-700" : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <UserButton />
        </Show>
        <Show when="signed-out">
          <SignInButton mode="modal">
            <button className="btn-primary">Sign in</button>
          </SignInButton>
        </Show>
      </div>
      <Show when="signed-in">
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 pb-2 sm:hidden">
          {all.map((l) => (
            <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-lg px-3 py-1 text-sm text-stone-600">
              {l.label}
            </Link>
          ))}
        </nav>
      </Show>
    </header>
  );
}
