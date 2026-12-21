import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import ConvexClientProvider from "@/components/ConvexClientProvider";
import Nav from "@/components/Nav";
import StoreUser from "@/components/StoreUser";
import "./globals.css";

export const metadata: Metadata = {
  title: "LendLoop: borrow what you need, lend what you don't",
  description: "A neighborhood tool-lending board.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">
          <ConvexClientProvider>
            <StoreUser />
            <Nav />
            <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
          </ConvexClientProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
