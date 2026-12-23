"use client";

import { useEffect, useState } from "react";
import { useConvexAuth, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";

// After someone signs in with Clerk, make sure they have a LendLoop
// user record in Convex (created the first time, refreshed after that).
export function useStoreUser() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const storeUser = useMutation(api.users.store);
  const [userId, setUserId] = useState<Id<"users"> | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    // Ignore the result if the person signs out before it comes back
    let cancelled = false;
    storeUser().then((id) => {
      if (!cancelled) setUserId(id);
    });
    return () => {
      cancelled = true;
      setUserId(null); // signed out, so forget who it was
    };
  }, [isAuthenticated, storeUser]);

  return {
    // Still working out who this is
    isLoading: isLoading || (isAuthenticated && userId === null),
    // Signed in AND their LendLoop record exists
    isReady: isAuthenticated && userId !== null,
  };
}