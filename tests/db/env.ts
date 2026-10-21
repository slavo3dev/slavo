import { execFileSync } from "node:child_process";

/**
 * Where the database tests run, and how to reach it. Refuses anything that isn't the local
 * stack or an explicitly named staging project, and never prints keys.
 *
 * Local (default): reads `supabase status -o env` for the slavo-local stack and runs SQL
 * through `docker exec` into its database container.
 *
 * Staging: set SLAVO_DB_TARGET=staging, SLAVO_STAGING_PROJECT_REF, SLAVO_DB_API_URL (must
 * contain the project ref), SLAVO_DB_ANON_KEY, SLAVO_DB_SERVICE_ROLE_KEY and SLAVO_DB_URL
 * (for psql). Production is refused: the URL must not equal NEXT_PUBLIC_SUPPABASE_URL.
 */
export interface DbEnv {
  target: "local" | "staging";
  apiUrl: string;
  anonKey: string;
  serviceKey: string;
  /** Runs SQL as the database owner and returns the unaligned, tuples-only output. */
  sql: (query: string) => string;
}

const LOCAL_CONTAINER = "supabase_db_slavo-local";

function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const match = /^([A-Z_]+)="?(.*?)"?$/.exec(line.trim());
    if (match) out[match[1]] = match[2];
  }
  return out;
}

export function dbEnv(): DbEnv {
  const production = process.env.NEXT_PUBLIC_SUPPABASE_URL;
  if (process.env.SLAVO_DB_TARGET === "staging") {
    const ref = process.env.SLAVO_STAGING_PROJECT_REF ?? "";
    const apiUrl = process.env.SLAVO_DB_API_URL ?? "";
    const dbUrl = process.env.SLAVO_DB_URL ?? "";
    if (!ref || !apiUrl.includes(ref) || !dbUrl.includes(ref)) throw new Error("Staging target needs SLAVO_STAGING_PROJECT_REF, and API and DB URLs for that project.");
    if (production && apiUrl.replace(/\/$/, "") === production.replace(/\/$/, "")) throw new Error("Refusing to run database tests against the production project.");
    return {
      target: "staging",
      apiUrl,
      anonKey: process.env.SLAVO_DB_ANON_KEY ?? "",
      serviceKey: process.env.SLAVO_DB_SERVICE_ROLE_KEY ?? "",
      sql: (query) => execFileSync("psql", [dbUrl, "-v", "ON_ERROR_STOP=1", "-tA", "-c", query], { encoding: "utf8" }).trim(),
    };
  }
  const status = parseEnv(execFileSync("supabase", ["status", "-o", "env"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  const apiUrl = status.API_URL ?? "";
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(apiUrl)) throw new Error("The local stack isn't running (supabase start), or isn't local.");
  return {
    target: "local",
    apiUrl,
    anonKey: status.ANON_KEY ?? "",
    serviceKey: status.SERVICE_ROLE_KEY ?? "",
    sql: (query) => execFileSync("docker", ["exec", "-i", LOCAL_CONTAINER, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-tA", "-c", query], { encoding: "utf8" }).trim(),
  };
}
