# 19c. OpenAI SDK and model migration (AI Mentor)

22 Dec 2026 · branch `develop` · not deployed. This work sits between Phase 02B.2 Part A and Part B. Part B has not started.

## Summary

- **SDK:** the AI Mentor now runs on openai **7.81.0** (was 3.3.0). We made the upgrade ourselves. Outside PR #185 proposed the same fix, and it was closed unmerged (§1).
- **Model:** `gpt-3.5-turbo`, which OpenAI has retired, is replaced by **`gpt-6-luna`**, which the server-only `OPENAI_MODEL` can change.
- **Request:** it now carries reasoning-model parameters and a cap on output tokens. Each request has a 25-second timeout and at most one retry.
- **Logs:** failures record only the error class and HTTP status.
- **Node.js 24** is now pinned in `package.json` (`engines`) and `.nvmrc`.
- **Tests:** everything passes on this machine and the local stack: unit, smoke, integration, typecheck and lint.
- **Not done (owner action):**
  - The model's availability to our OpenAI project could not be checked.
  - No real OpenAI request was made.

  The reason: OpenAI rejects the `OPENAI_API_KEY` in the local `.env` (HTTP 401 `invalid_api_key`). See §6.

## 1. PR #185 (outside contribution), closed

- **What it proposed:** a move from openai v3 to v4, from the account `powerdynamite`.
- **Review:** the code was correct. The lockfile used only registry packages, and the PR changed no scripts. It conflicted with `develop`.
- **The account:** it sends many templated, tool-made PRs (about 59 in 2–3 weeks). The commit author is recorded as a bot, and the tool it names ("API Autofix") can't be checked.
- **Decision:** not merged, and its Vercel preview not authorized. Authorizing would build a stranger's fork with the team's preview settings. We made the change on our side, on the current SDK.

## 2. What was built

| File | Change |
|---|---|
| `lib/ai/mentor.server.ts` (new, `server-only`) | `resolveMentorConfig` reads `OPENAI_MODEL`: blank means `gpt-6-luna`; a model outside `SUPPORTED_MODELS` (`gpt-6-luna`, `gpt-6-sol`) is a configuration error, never a guess. It also holds the output cap, reasoning effort, timeout, retries and the safe failure log. |
| `pages/api/answerByAi.ts` | Uses that config. The SDK's `chat.completions.create` returns the completion itself (v3 wrapped it in `.data`). `export const config = { maxDuration: 60 }`. An answer cut off at the cap ends with a note saying so. A response with no visible text answers "No answer returned." |
| `tests/unit/ai-mentor.test.ts` | 13 tests (was 4), §5 |
| `package.json`, `yarn.lock` | `openai` `^7.81.0` (registry only; openai 3.3.0 and axios 0.26.1 gone); `@types/node` 18.7.16 → `^24` (24.19.5); `"engines": { "node": "24.x" }` |
| `.nvmrc` (new) | `24` |

**Unchanged:**
- sign-in required (`requireUser`);
- the three personas and their prompts;
- the 4,000-character question limit, and the empty-question message;
- the rate limits: 5 a minute and 30 an hour per learner, on the shared store;
- no conversation is stored;
- the browser still gets a polite message, not an error page.

## 3. Request parameters for `gpt-6-luna`

From OpenAI's model page and launch post (sources below):
- It supports Chat Completions.
- It has reasoning tokens, with `reasoning.effort` set to `none`, `low`, `medium` (default), `high`, `xhigh` or `max`.
- Output is capped at 128,000 tokens.
- Price per million tokens: $0.10 input and $0.50 output.
- The free tier isn't supported. The page states no other access requirement.

| Parameter | Before | Now | Why |
|---|---|---|---|
| `model` | `gpt-3.5-turbo` | `OPENAI_MODEL`, default `gpt-6-luna` | Old model retired |
| `temperature` | 0.2 | **not sent** | The model page doesn't say reasoning models accept non-default sampling, and earlier OpenAI reasoning models rejected it |
| Output cap | none | `max_completion_tokens: 4000` | `max_tokens` is the legacy parameter that reasoning models reject. This cap counts reasoning tokens too. |
| `reasoning_effort` | – | `"low"` | Mentor answers are advice; lower effort is faster and cheaper than the `medium` default |
| `messages` roles | `system`, `user` | unchanged | `system` is still accepted on Chat Completions |

**Still to verify on a real request (§6):** that the API accepts these three parameters without a 400 error.

**`gpt-6-sol`:** allowed because it is the same family, launched together, but it has **not** been tried. To add any other model, check its parameters first.

## 4. Timeout, retries and logs

- **Timeout:** 25 seconds per attempt. The SDK's default is 10 minutes.
- **Retries:** at most one. The SDK retries only connection errors, 408, 409, 429 and 5xx, with backoff and honouring `Retry-After`. It never retries 400, 401, 403 or 404. A chat completion has no side effect besides cost, so one repeat is safe.
- **Duration:** the worst case is two 25-second attempts plus backoff, which fits the route's 60-second `maxDuration`. A test checks this.
- **Logs:** a failure is logged as `{ errorClass, status }` only. Provider messages are never logged, because OpenAI's 401 message quotes part of the key. The question, the answer and the key are never logged either. An unsupported `OPENAI_MODEL` logs a fixed line. Tests check all of this.

## 5. Test results

All results come from this machine (Node 24.15.0) and the local Supabase stack, **not** production or Vercel. OpenAI is mocked in unit tests. No real OpenAI request was made.

| Check | Result |
|---|---|
| `yarn typecheck` | Pass (with `@types/node` 24) |
| `yarn lint` | 0 errors, 75 warnings (was 76; the `catch (e: any)` is gone) |
| `yarn test` | 21 files, **256 passed** (was 247) |
| `yarn test:smoke` | **102 passed**, including a production build on Node 24 |
| `yarn test:integration` | **11 passed** |
| Model listing with the `.env` key | **HTTP 401 `invalid_api_key`**: availability not verified |

The new and updated mentor tests check:
- request shape: model, `reasoning_effort`, `max_completion_tokens`, no `temperature`, no `max_tokens`;
- client options: timeout and retries;
- answers: an empty answer, and the cut-short note;
- failure logs: no key fragment, question or provider message;
- `OPENAI_MODEL`: default, trimming, supported and unsupported values (the latter means no OpenAI call);
- the route's duration budget;
- `server-only`;
- empty, oversized and GET requests (no call).

## 6. Owner actions

1. **Fix the OpenAI key.** The `OPENAI_API_KEY` in the local `.env` is rejected (401). Create a key in the OpenAI project that will pay for the mentor, and put it in `.env` and in Vercel (Production and Preview). The Vercel key may differ from the local one; check that it is still valid too.
2. **Verify the model and make one controlled request.** Once the key works, Claude can:
   - list models to confirm `gpt-6-luna` is available to the project;
   - send one short question through the local app (`yarn dev:local`, local stack, a local test account).

   This confirms the parameters in §3 are accepted. Its cost is a fraction of a cent.
3. **Vercel settings:**
   - Set `OPENAI_MODEL=gpt-6-luna`. It is optional; blank means the same.
   - Set Project Settings → Build and Deployment → Node.js Version to 24.x. `engines` in `package.json` overrides it anyway.
   - Under Fluid compute the 60-second `maxDuration` is within every plan's limit.
4. **CI:** this repository has no CI workflow (`.github/` doesn't exist), so CI has no Node version to standardize. If one is added, use `node-version-file: .nvmrc`.
5. **Commit** when ready: `package.json`, `yarn.lock`, `.nvmrc`, `lib/ai/`, `pages/api/answerByAi.ts`, `tests/unit/ai-mentor.test.ts`, and the docs.
6. **Don't deploy `develop` yet.** Production still needs migration 0500, the post-check and the hosted readiness checks ([19b](./19b-production-release-report.md)).

## 7. Limitations

- Model availability and parameter acceptance are documented but not yet confirmed against our project (§6).
- The answer quality and length of `gpt-6-luna` at `low` effort haven't been reviewed. Raise `REASONING_EFFORT` or `MAX_COMPLETION_TOKENS` in one place if answers are too thin or are cut short.
- A real OpenAI outage still gives the learner the polite message, after up to one retry.

## Next phase

Stop for review. After approval, continue **Phase 02B.2**: finish Part A on production (0500, post-check, live checks), then Part B with its approval.

Sources: [GPT-6 Luna model page](https://developers.openai.com/api/docs/models/gpt-6-luna.md), [Introducing GPT-6 Sol and Luna](https://openai.com/index/introducing-gpt-6-sol-and-luna/), [OpenAI models](https://developers.openai.com/api/docs/models).
