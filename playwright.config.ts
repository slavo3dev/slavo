import { defineConfig } from "@playwright/test";

/**
 * Browser suites against a production build that talks to the LOCAL Supabase stack
 * (scripts/test/local-app.mjs), never the production project:
 *   - smoke (tests/smoke): every route, design and journey checks;
 *   - integration (tests/integration): sign-in, cookie and bearer sessions, two-account
 *     isolation, CSRF and direct API authorization (Phase 02B.1).
 * Start the stack and reset it first: supabase start && supabase db reset.
 */
export default defineConfig({
  use: { baseURL: "http://localhost:3100" },
  projects: [
    { name: "smoke", testDir: "./tests/smoke" },
    { name: "integration", testDir: "./tests/integration", fullyParallel: false },
  ],
  webServer: {
    command: "node scripts/test/local-app.mjs",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
