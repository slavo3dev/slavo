import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const root = resolve(__dirname);

/**
 * Database security tests (Phase 02A). They run only against a LOCAL Supabase stack
 * (`supabase start`) or an explicitly named STAGING project; see tests/db/env.ts.
 * `yarn test` doesn't include them. Run with `yarn test:db`.
 */
export default defineConfig({
  resolve: {
    alias: [{ find: /^(lib|components|context|Types)\//, replacement: `${root}/$1/` }],
  },
  test: {
    environment: "node",
    include: ["tests/db/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
