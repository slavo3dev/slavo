"use client";

import { useContext } from "react";
import Link from "next/link";
import UserInfoContext from "context/UserInfoContext";
import { loginHref } from "lib/auth/returnPath";

/**
 * Sign-in hint on track pages. Logging in from here returns the learner to the
 * same track (safe `?next=` return path).
 */
export function TrackAuthPrompt({ trackPath }: { trackPath: string }) {
  const { userInfo } = useContext(UserInfoContext);
  if (userInfo?.email) {
    return <p className="text-sm text-border">You&rsquo;re signed in. We&rsquo;ll use your account when personalized plans open.</p>;
  }
  return (
    <p className="text-sm text-border">
      Have an account?{" "}
      <Link href={loginHref(trackPath)} className="font-semibold text-white underline underline-offset-4 hover:text-glow">
        Log in
      </Link>{" "}
      and you&rsquo;ll come straight back here.
    </p>
  );
}
