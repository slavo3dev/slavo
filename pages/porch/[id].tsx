import type { GetServerSideProps, NextPage } from "next";
import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import { useContext } from "react";
import { PenLine, Sprout } from "lucide-react";
import UserInfoContext from "@/context/UserInfoContext";
import { failPublicRead } from "lib/supabase/publicRead";
import { supabasePublic } from "lib/supabase/public";
import { authorLabel, PORCH_PUBLIC_VIEW } from "lib/porch/public";
import { loginHref } from "lib/auth/returnPath";

type PublicPorchUpdate = { new_id: string; created_at: string; text: string | null; author_name: string | null; author_email: string | null };

type Props = { update: PublicPorchUpdate | null };

const PorchUpdatePage: NextPage<Props> = ({ update }) => {
  if (!update) {
    return (
      <main className="max-w-3xl px-6 py-16 mx-auto">
        <h1 className="text-2xl font-bold text-primary">Update not found</h1>
        <p className="mt-2 text-secondary">
          The update you’re looking for doesn’t exist or was removed.
        </p>
        <div className="mt-6">
          <Link href="/porch" className="text-primary hover:underline">
            ← Back to Porch
          </Link>
        </div>
      </main>
    );
  }

  const displayName = authorLabel(update.author_name);
  const created = new Date(update.created_at);

  return (
    <>
      <Head>
        <title>Learning update | Slavo.io</title>
        <meta
          name="description"
          content={truncate(update.text ?? (update as any).content ?? "Learning update", 140)}
        />
        <meta property="og:title" content="Learning update | Slavo.io" />
        <meta
          property="og:description"
          content={truncate(update.text ?? (update as any).content ?? "Learning update", 140)}
        />
      </Head>

      <main className="min-h-screen bg-page px-6 py-10 sm:py-14">
        <div className="mx-auto max-w-2xl">
          <Link href="/porch" className="inline-flex items-center gap-1 text-sm font-medium text-secondary hover:text-primary">
            <span aria-hidden="true">←</span> Back to Porch
          </Link>

          <article className="mt-5 rounded-2xl border border-border bg-white p-6 shadow-sm sm:p-8">
            <header className="flex items-center gap-3">
              <Avatar name={displayName} avatarUrl={(update as any).avatar_url} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-primary">{displayName}</p>
                {update.author_email ? (
                  <a href={`mailto:${update.author_email}`} className="block break-all text-xs text-accent hover:underline">
                    {update.author_email}
                  </a>
                ) : null}
                <p className="text-xs text-muted">
                  <time dateTime={update.created_at}>{formatDate(created)}</time>
                </p>
              </div>
            </header>

            <h1 className="sr-only">Learning update from {displayName}</h1>
            <p className="mt-6 whitespace-pre-wrap text-lg leading-8 text-primary">
              {update.text ?? (update as any).content ?? (update as any).title ?? "Learning update"}
            </p>

            <footer className="mt-8 flex items-center justify-between border-t border-border pt-5">
              <Link href="/porch" className="text-sm font-semibold text-accent hover:underline">
                See all updates →
              </Link>
            </footer>
          </article>

          <JoinPrompt updateId={update.new_id} />
        </div>
      </main>
    </>
  );
};

function JoinPrompt({ updateId }: { updateId: string }) {
  const { userInfo } = useContext(UserInfoContext);
  const isAuth = !!userInfo?.email;

  return (
    <aside className="mt-6 rounded-2xl bg-primary p-6 text-white sm:p-8">
      <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-glow">
        <span className="h-1.5 w-1.5 rounded-full bg-glow" aria-hidden="true" />
        {isAuth ? "Your turn" : "Learn in public"}
      </p>
      <p className="mt-3 font-serif text-2xl leading-snug text-white">
        {isAuth
          ? "What did you learn today? Share one small step."
          : "Join Slavo.io to like, comment and share your own progress."}
      </p>
      <Link
        href={isAuth ? "/porch" : loginHref(`/porch/${updateId}`)}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-glow focus-visible:ring-offset-2 focus-visible:ring-offset-primary"
      >
        <PenLine className="h-4 w-4" aria-hidden="true" />
        {isAuth ? "Post your own update" : "Join free"}
      </Link>
    </aside>
  );
}

export default PorchUpdatePage;

export const getServerSideProps: GetServerSideProps<Props> = async (ctx) => {
  const id = ctx.params?.id;
  if (typeof id !== "string" || !id) return { props: { update: null } };

  // Porch rows are keyed by new_id. The public view gives display fields only: the author's
  // name, and their email only if they chose to share it.
  const { data, error } = await supabasePublic
    .from(PORCH_PUBLIC_VIEW)
    .select("new_id, created_at, text, author_name, author_email")
    .eq("new_id", id)
    .maybeSingle();

  // A failed read is a server error, not "Update not found".
  if (error) failPublicRead("Porch update", error);

  return { props: { update: (data as PublicPorchUpdate | null) ?? null } };
};

/* helpers */

// A fixed locale and UTC (labelled), as the server renders, so the browser agrees (React error 418).
function formatDate(d: Date) {
  return d.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

function Avatar({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) {
  return avatarUrl ? (
    <Image
      src={avatarUrl}
      alt={`${name} avatar`}
      width={40}
      height={40}
      className="object-cover w-10 h-10 rounded-full"
    />
  ) : (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tint text-accent" title={name}>
      <Sprout className="h-5 w-5" aria-hidden="true" />
    </div>
  );
}

