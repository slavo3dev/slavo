import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const root = resolve(__dirname);

export default defineConfig({
  // Mirror tsconfig "baseUrl"/"paths" so modules using `lib/...` or `@/...` resolve in tests.
  resolve: {
    alias: [
      // Next resolves `server-only` to an empty module on the server; tests run as server code.
      { find: /^server-only$/, replacement: `${root}/node_modules/next/dist/compiled/server-only/empty.js` },
      { find: /^@\/(components|context|lib|public|Types)\//, replacement: `${root}/$1/` },
      { find: /^(lib|components|context|Types)\//, replacement: `${root}/$1/` },
    ],
  },
  test: {
    environment: "node",
    // Dummy values so modules that create the Supabase client can load. Tests never reach the network.
    env: { NEXT_PUBLIC_SUPPABASE_URL: "http://127.0.0.1:54321", NEXT_PUBLIC_SUPPABASE_KEY: "test-anon-key" },
    include: ["tests/unit/**/*.test.ts"],
  },
});
