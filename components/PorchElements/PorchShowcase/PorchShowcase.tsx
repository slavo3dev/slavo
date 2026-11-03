"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { Sprout } from "lucide-react";
import supabase from "lib/supabase";
import { authorLabel, PORCH_PUBLIC_VIEW } from "lib/porch/public";

type Props = {
  isAuthenticated?: boolean;
  limit?: number;
  className?: string;
};

type PorchShowcaseItem = {
  new_id: string;
  created_at: string;
  text: string | null;
  source: string | null;
  author_name: string | null;
};

export default function PorchShowcase({
  isAuthenticated = false,
  limit = 6,
  className = "",
}: Props) {
  const [rows, setRows] = React.useState<PorchShowcaseItem[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        const { data: result, error } = await supabase
          .from(PORCH_PUBLIC_VIEW)
          .select("new_id, created_at, text, source, author_name")
          .order("created_at", { ascending: false })
          .limit(limit);
        if (error) throw error;
        if (mounted) setRows(result as PorchShowcaseItem[]);
      } catch (e: any) {
        if (mounted) setError(e?.message ?? "Failed to load Porch updates");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [limit]);

  return (
    <section aria-labelledby="porch-showcase-heading" className={`relative px-6 lg:px-8 ${className}`}>
      <div className="mx-auto max-w-7xl py-16">
        <header className="mb-8">
          <h2 id="porch-showcase-heading" className="text-2xl sm:text-3xl font-bold text-primary">
            Porch: Public daily learning logs
          </h2>
          <p className="mt-2 max-w-2xl text-secondary">
            See what students are learning right now. Visitors can <span className="font-medium">view</span>; members can{" "}
            <span className="font-medium">update</span> and keep a streak.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link
              href="/porch"
              className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-charcoal focus:outline-none focus-visible:ring-2 focus-visible:ring-functional focus-visible:ring-offset-2"
            >
              View all on Porch
            </Link>
            {isAuthenticated ? (
              <Link
                href="/porch#new"
                className="inline-flex items-center justify-center rounded-xl border border-border bg-white px-5 py-2.5 text-sm font-semibold text-secondary transition hover:border-border hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-functional focus-visible:ring-offset-2"
              >
                Post your update
              </Link>
            ) : (
              <Link
                href="/login?next=/porch"
                className="inline-flex items-center justify-center rounded-xl border border-border bg-white px-5 py-2.5 text-sm font-semibold text-secondary transition hover:border-border hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-functional focus-visible:ring-offset-2"
              >
                Sign in to track your progress
              </Link>
            )}
          </div>
        </header>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: limit }).map((_, i) => (
              <div key={i} className="h-40 animate-pulse rounded-2xl border border-border bg-subtle" />
            ))}
          </div>
        ) : error ? (
          <div role="status" className="rounded-lg border border-border bg-subtle p-4 text-sm text-primary">{error}</div>
        ) : rows && rows.length > 0 ? (
          <ul role="list" className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((u) => (
              <li key={u.new_id} className="group">
                <Link
                  href={`/porch/${u.new_id}`}
                  aria-label={`Read learning update: ${truncateLabel(u.text)}`}
                  className="block h-full rounded-2xl hover:no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-functional focus-visible:ring-offset-2"
                >
                <article className="flex h-full flex-col rounded-2xl border border-border bg-white p-5 shadow-sm transition group-hover:border-accent group-hover:shadow-md">
                  <header className="flex items-center gap-3">
                  <Avatar name={authorLabel(u.author_name)} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-primary">
                      {authorLabel(u.author_name)}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-muted">
                      <time dateTime={u.created_at}>{timeAgo(new Date(u.created_at))}</time>
                      {typeof (u as any).streak === "number" && (u as any).streak > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2 py-0.5 text-[11px] font-medium text-primary">
                          {(u as any).streak}-day streak
                        </span>
                      )}
                    </div>
                  </div>
                  </header>

                  <p className="mt-3 line-clamp-3 text-sm text-secondary">
                    {u.text ?? (u as any).content ?? (u as any).title ?? "Learning update"}
                  </p>

                  {Array.isArray((u as any).topics) && (u as any).topics.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {(u as any).topics.slice(0, 4).map((t: string) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs text-primary border border-border shadow-sm"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-muted" />
                          {t}
                        </span>
                      ))}
                      {(u as any).topics.length > 4 && (
                        <span className="text-xs text-muted">+{(u as any).topics.length - 4} more</span>
                      )}
                    </div>
                  )}

                  <footer className="mt-auto flex items-center pt-5">
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-accent">
                      Read update
                      <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
                    </span>
                  </footer>
                </article>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-border bg-white p-10 text-center shadow-sm">
            <p className="text-secondary">
              No updates yet.{" "}
              {isAuthenticated ? (
                <Link href="/porch#new" className="font-medium text-primary underline">
                  Post your first update
                </Link>
              ) : (
                <>
                  <Link href="/login?next=/porch" className="font-medium text-primary underline">
                    Sign in
                  </Link>{" "}
                  to start tracking your progress.
                </>
              )}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

/* subcomponents */

function truncateLabel(text: string | null) {
  const value = (text ?? "").trim();
  return value.length > 60 ? `${value.slice(0, 60)}…` : value || "Learning update";
}

function Avatar({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) {
  return avatarUrl ? (
    <Image src={avatarUrl} alt={`${name} avatar`} width={40} height={40} className="h-10 w-10 rounded-full object-cover" />
  ) : (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tint text-accent" title={name}>
      <Sprout className="h-5 w-5" aria-hidden="true" />
    </div>
  );
}

/* utils */

function timeAgo(date: Date) {
  const diff = (Date.now() - date.getTime()) / 1000;
  const mins = Math.floor(diff / 60);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

