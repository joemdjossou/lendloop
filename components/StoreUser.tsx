"use client";

import { useConvexAuth, useMutation } from "convex/react";
import { useEffect, useRef } from "react";
import { api } from "@/convex/_generated/api";

/** Syncs the signed-in Clerk user into Convex once per session. */
export default function StoreUser() {
  const { isAuthenticated } = useConvexAuth();
  const store = useMutation(api.users.store);
  const done = useRef(false);
  useEffect(() => {
    if (isAuthenticated && !done.current) {
      done.current = true;
      store().catch(() => (done.current = false));
    }
    if (!isAuthenticated) done.current = false;
  }, [isAuthenticated, store]);
  return null;
}
