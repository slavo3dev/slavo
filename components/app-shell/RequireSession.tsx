"use client";

import { useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import UserInfoContext from "context/UserInfoContext";
import { loginHref } from "lib/auth/returnPath";
import { LoadingStatus, Skeleton } from "@/components/ui";
import supabase, { sessionReady } from "lib/supabase";

/**
 * Client-side gate for workspace routes. The Supabase session lives in the
 * browser (local storage), so the check runs here; signed-out visitors go to
 * /login with a safe return path. API routes still verify the session token
 * on every request; this gate is only for navigation.
 */
export function RequireSession({ children }: { children: ReactNode }) {
  const { userInfo } = useContext(UserInfoContext);
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let active = true;
    sessionReady.then(() => supabase.auth.getSession()).then(({ data }) => {
      if (!active) return;
      if (!data.session) router.replace(loginHref(pathname));
      else setChecked(true);
    });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  if (!checked || !userInfo) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-6 py-12 lg:px-8">
        <LoadingStatus label="Checking your session" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  return <>{children}</>;
}
