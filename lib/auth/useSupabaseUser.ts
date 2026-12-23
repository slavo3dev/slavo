"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import supabase, { sessionReady } from "lib/supabase";

/**
 * The signed-in Supabase user, kept in sync with auth changes. Shared by
 * pages/_app.tsx and the App Router providers so both routers see the same
 * session. `ready` turns true once the stored session has been read.
 */
export function useSupabaseUser() {
  const [userInfo, setUserInfo] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    sessionReady
      .then(() => supabase.auth.getSession())
      .then(({ data }) => {
        if (!isMounted) return;
        setUserInfo(data.session?.user ?? null);
      })
      .catch(() => {
        // Keep userInfo null.
      })
      .finally(() => {
        if (isMounted) setReady(true);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserInfo(session?.user || null);
      setReady(true);
    });

    return () => {
      isMounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  return { userInfo, setUserInfo, ready };
}
