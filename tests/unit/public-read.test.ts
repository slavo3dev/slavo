import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";
import { failPublicRead, publicReadFailure, schemaNotReady } from "lib/supabase/publicRead";

const result: { data: unknown; error: { code: string; message: string } | null } = { data: [], error: null };

vi.mock("lib/supabase/public", () => {
  const query = {
    select: () => query,
    order: () => query,
    range: () => Promise.resolve(result),
  };
  return { supabasePublic: { from: () => query } };
});

function call(handler: (req: NextApiRequest, res: NextApiResponse) => unknown) {
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    setHeader(name: string, value: string) {
      this.headers[name] = value;
      return this;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
  };
  return Promise.resolve(handler({ method: "GET", query: {} } as unknown as NextApiRequest, res as unknown as NextApiResponse)).then(() => res);
}

describe("public reads fail loudly instead of rendering empty pages (02B.2 item 5)", () => {
  beforeEach(() => {
    result.data = [];
    result.error = null;
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("recognises an unmigrated schema", () => {
    expect(schemaNotReady({ code: "42703" })).toBe(true); // like_count does not exist
    expect(schemaNotReady({ code: "42501" })).toBe(true);
    expect(schemaNotReady({ code: "PGRST204" })).toBe(true);
    expect(schemaNotReady({ code: "57014" })).toBe(false);
    expect(schemaNotReady(null)).toBe(false);
  });

  it("throws for static pages, naming the missing migrations", () => {
    expect(() => failPublicRead("Porch feed", { code: "42703", message: "column porch.like_count does not exist" })).toThrow(/migrations 0200–0400/);
    expect(() => failPublicRead("Free resources", { code: "57014" })).toThrow(/public read failed \(57014\)/);
    expect(publicReadFailure("x", { code: "42703" })).not.toMatch(/like_count|email/);
  });

  it("the feed API answers 503 SCHEMA_NOT_READY, 500 for other errors, never an empty 200", async () => {
    const { default: feed } = await import("pages/api/porch/feed");
    result.error = { code: "42703", message: "column porch.like_count does not exist" };
    const notReady = await call(feed);
    expect(notReady.statusCode).toBe(503);
    expect(notReady.body).toMatchObject({ code: "SCHEMA_NOT_READY" });
    expect(notReady.headers["Cache-Control"]).toBe("no-store");

    result.error = { code: "57014", message: "timeout" };
    expect((await call(feed)).statusCode).toBe(500);

    result.error = null;
    result.data = [{ new_id: 1, created_at: "2026-12-21T00:00:00Z", text: "t", source: "", like_count: 2 }];
    const ok = await call(feed);
    expect(ok.statusCode).toBe(200);
    expect(ok.body).toEqual([expect.objectContaining({ new_id: "1", likesCount: 2 })]);
  });
});
