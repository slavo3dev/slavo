/**
 * Public reads must fail loudly, never render as an empty list (Phase 02B.2, item 5).
 *
 * The public Porch and resources pages read columns that exist only after migrations
 * 0200–0400 (for example `porch.like_count`). Against an unmigrated database the read fails
 * with an undefined-column or permission error. Treating that as "no posts" would publish
 * a silently empty page, so instead:
 *
 * - static pages throw, so `next build` fails with this message, and a background
 *   revalidation keeps the last good page;
 * - API routes answer 503 `SCHEMA_NOT_READY` (or 500 for other errors), which the page
 *   shows as an "unavailable" notice.
 */

export interface DbError {
  code?: string | null;
  message?: string | null;
}

/** Undefined column or table, permission denied, or a column unknown to the API's schema cache. */
const SCHEMA_CODES = new Set(["42703", "42P01", "42501", "PGRST204"]);

export function schemaNotReady(error: DbError | null | undefined): boolean {
  return Boolean(error?.code && SCHEMA_CODES.has(error.code));
}

export function publicReadFailure(what: string, error: DbError): string {
  const code = error.code ?? "unknown";
  return schemaNotReady(error)
    ? `${what}: the database schema is not ready (${code}). This code needs migrations 0200–0400; code and migrations ship together (report 18).`
    : `${what}: the public read failed (${code}).`;
}

/** For getStaticProps and getServerSideProps: never turn a failed read into an empty page. */
export function failPublicRead(what: string, error: DbError): never {
  throw new Error(publicReadFailure(what, error));
}
