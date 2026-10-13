// Next.js resolves `server-only` to its bundled copy (next/dist/compiled/server-only):
// an empty module on the server, and a build error if a Client Component imports it.
declare module "server-only" {}
