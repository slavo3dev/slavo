// A stand-in for the OpenAI Chat Completions API, for the local smoke and integration suites
// (B7). scripts/test/local-app.mjs points the app at it with OPENAI_BASE_URL, so the normal
// suites never reach OpenAI and cost nothing, and the tests can read back exactly what the app
// would have sent. Listens on 127.0.0.1 only. Never used with SLAVO_LIVE_OPENAI=1.
//
//   POST /v1/chat/completions  records the request, answers with a short fake reply
//   GET  /__requests           the recorded request bodies (newest last, at most 200)
//   POST /__control            {"failNext": n, "delayMs": ms}: the next n calls answer 400
//                              (not retried by the SDK); every call waits delayMs first
//   POST /__reset              clears the recording and the controls
import { createServer } from "node:http";

export function startFakeOpenAI(port = 3199) {
  let requests = [];
  let failNext = 0;
  let delayMs = 0;
  const send = (res, status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) req.destroy();
    });
    req.on("end", async () => {
      const body = raw ? JSON.parse(raw) : null;
      if (req.method === "GET" && req.url === "/__requests") return send(res, 200, requests);
      if (req.method === "POST" && req.url === "/__reset") {
        requests = [];
        failNext = 0;
        delayMs = 0;
        return send(res, 200, { ok: true });
      }
      if (req.method === "POST" && req.url === "/__control") {
        failNext = Number(body?.failNext ?? failNext);
        delayMs = Number(body?.delayMs ?? delayMs);
        return send(res, 200, { ok: true });
      }
      if (req.method === "POST" && req.url === "/v1/chat/completions") {
        requests = [...requests, body].slice(-200);
        if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
        if (failNext > 0) {
          failNext -= 1;
          return send(res, 400, { error: { message: "Fake failure for tests.", type: "invalid_request_error" } });
        }
        const turns = (body?.messages ?? []).filter((message) => message.role === "user").length;
        return send(res, 200, {
          id: `chatcmpl-fake-${requests.length}`,
          object: "chat.completion",
          created: Math.floor(Date.now() / 1000),
          model: body?.model ?? "fake",
          choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: `**Fake mentor answer** ${turns}: think about the idea first, then try one small step.` } }],
          usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
        });
      }
      send(res, 404, { error: { message: "Not found." } });
    });
  });
  server.listen(port, "127.0.0.1");
  return server;
}
