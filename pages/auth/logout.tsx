import { useEffect } from "react";
import { useRouter } from "next/router";
import supabase, { sessionReady } from "lib/supabase";

/** Signs out on this device (revokes the session and clears the session cookie), then goes home. */
export default function AuthLogout() {
  const router = useRouter();
  useEffect(() => {
    sessionReady
      .then(() => supabase.auth.signOut({ scope: "local" }))
      .catch(() => undefined)
      .finally(() => router.replace("/"));
  }, [router]);
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="font-serif text-2xl text-primary">Signing you out…</h1>
    </main>
  );
}
