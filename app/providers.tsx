"use client";

import { useMemo, type ReactNode } from "react";
import UserInfoContext from "context/UserInfoContext";
import { useSupabaseUser } from "lib/auth/useSupabaseUser";

/**
 * Client providers for App Router routes. Uses the same session hook and
 * context as pages/_app.tsx, so shared components (navigation, notifications,
 * login) behave identically under both routers.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  const { userInfo, setUserInfo } = useSupabaseUser();
  const value = useMemo(() => ({ userInfo, setUserInfo }), [userInfo, setUserInfo]);
  return <UserInfoContext.Provider value={value}>{children}</UserInfoContext.Provider>;
}
