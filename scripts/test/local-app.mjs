#!/usr/bin/env node
// Builds and starts the app against the LOCAL Supabase stack (slavo-local) for the smoke and
// integration suites (Phase 02B.1). Refuses anything that isn't a local stack. Keys are read
// from `supabase status` and passed to the child processes only; nothing is printed.
//
// The app code expects the hardened schema (migrations 0200–0400), which only the local stack
// and staging have, so browser tests never run against the production project.
import { execFileSync, spawn } from "node:child_process";
import { startFakeOpenAI } from "./fake-openai.mjs";

// `--dev` runs `next dev` instead of build + start (yarn dev:local), for working on code that
// needs migrations 0200–0400 while production doesn't have them yet.
const DEV = process.argv.includes("--dev");
const PORT = process.env.SLAVO_TEST_PORT ?? (DEV ? "3000" : "3100");

function localStack() {
  let text;
  try {
    text = execFileSync("supabase", ["status", "-o", "env"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    throw new Error("Start the local stack first: supabase start (then supabase db reset).");
  }
  const env = {};
  for (const line of text.split("\n")) {
    const match = /^([A-Z_]+)="?(.*?)"?$/.exec(line.trim());
    if (match) env[match[1]] = match[2];
  }
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(env.API_URL ?? "")) throw new Error("The Supabase stack isn't local; refusing.");
  return env;
}

const stack = localStack();
const env = {
  ...process.env,
  NEXT_PUBLIC_SUPPABASE_URL: stack.API_URL,
  NEXT_PUBLIC_SUPPABASE_KEY: stack.ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: stack.SERVICE_ROLE_KEY,
  NEXT_PUBLIC_BASE_URL: `http://localhost:${PORT}`,
  // Vercel's servers run in UTC; so does the local server, so time-zone bugs show up in tests.
  TZ: "UTC",
  // Saved progress (Phase 02B.2 Part B) is on for the local stack only; production needs approval.
  LEARNING_PERSISTENCE_ENABLED: "true",
};

// B7: the AI Mentor talks to a local fake OpenAI (scripts/test/fake-openai.mjs) unless the opt-in
// live check asks for the real one (SLAVO_LIVE_OPENAI=1) or this is `yarn dev:local`.
const FAKE_OPENAI_PORT = 3199;
if (!DEV && process.env.SLAVO_LIVE_OPENAI !== "1") {
  startFakeOpenAI(FAKE_OPENAI_PORT);
  env.OPENAI_BASE_URL = `http://127.0.0.1:${FAKE_OPENAI_PORT}/v1`;
  env.OPENAI_API_KEY = "fake-local-key";
}

const run = (args) =>
  new Promise((resolve, reject) => {
    const child = spawn("npx", ["next", ...args], { env, stdio: ["ignore", "inherit", "inherit"] });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`next ${args[0]} exited with ${code}`))));
  });

if (!DEV) await run(["build"]);
const server = spawn("npx", ["next", DEV ? "dev" : "start", "-p", PORT], { env, stdio: ["ignore", "inherit", "inherit"] });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 0));
