# AI orchestration — provider-independent narration

Status: development branch `claude/ai-orchestration` (stacked on #211). Not merged, not deployed.

## The boundary

| Layer | Role | Can change a verdict? |
| --- | --- | --- |
| Watch-RKP engine (`src/astrology`, mirrored to `functions/src/engine`) | Calculates and judges | — it *is* the verdict |
| Diagnosis, remedy selection, ReadingContract (`functions/src/oracle`) | Deterministic, from the verdict | No |
| **AI orchestration (`functions/src/ai`)** | Sends a finished brief to a model, returns prose | **No** |
| Narration validator (`oracle/narrationValidator.ts`) | Rejects prose the contract does not support | No |

`functions/src/ai` imports nothing from the engine (`ai/__tests__/boundary.test.ts` fails the build if it does). Every model, whatever its provider, receives the same prompt built from the already-settled ReadingContract, and its reply must pass the same contract check and the same deterministic validation. `ai/__tests__/narrationRouting.test.ts` proves that swapping the provider leaves the diagnosis, the protocol, the suggested questions and the contract fingerprint identical.

Prompts and the Oracle voice are unchanged. The baseline Anthropic request is byte-identical to the one sent before this layer (`ai/__tests__/providers.test.ts`), and the existing tests that inspect it pass unmodified.

## Pieces

| File | Purpose |
| --- | --- |
| `ai/types.ts` | The provider contract: `StructuredRequest` in, `ProviderResult` out, failures classified |
| `ai/providers/*.ts` | Adapters: `anthropic`, `openai`, `gemini`, `openai_compatible` (self-hosted: vLLM, Ollama, TGI, LM Studio…) |
| `ai/registry.ts` | Built-in models (only the baseline, `anthropic:claude-opus-5`) and cost estimation |
| `ai/routing.ts` | Task routes from `SHAMS_AI_CONFIG`; invalid config → baseline, logged |
| `ai/credentials.ts` | Server-side keys only |
| `ai/orchestrator.ts` | Primary → fallbacks within a time budget; shadows alongside |
| `ai/usage.ts` | One `ai call` log line per call: latency, tokens, outcome, estimated cost |
| `ai/shadowStore.ts` | Optional Firestore store of shadow replies (`aiShadowRuns`, server-only) |

Tasks routed: `reading_narration` (askWatchOracle) and `discussion_reply` (discussReading). `classifyQuestion` and `inferProfile` still call Anthropic directly; they are outside this task.

## Default behaviour (no configuration)

`SHAMS_AI_CONFIG` unset ⇒ both tasks use `anthropic:claude-opus-5`, no fallbacks, no shadows, and when the model fails the reading carries no prose (`narration: null`), exactly as today.

## Configuration

Set `SHAMS_AI_CONFIG` (JSON) in `functions/.env.<project>`; it is read at runtime and validated with Zod. Anything invalid is ignored in favour of the baseline, with an `ai config invalid` error log. No engine or composer code changes.

```json
{
  "models": {
    "openai:<model-id>": {
      "provider": "openai",
      "model": "<model-id>",
      "pricing": { "inputUsdPerMTok": 0, "outputUsdPerMTok": 0 }
    },
    "gemini:<model-id>": { "provider": "gemini", "model": "<model-id>" },
    "openai_compatible:<name>": {
      "provider": "openai_compatible",
      "model": "<served-model-name>",
      "baseUrl": "https://llm.example.com/v1",
      "apiKeyEnv": "SHAMS_AI_SELFHOSTED_KEY",
      "jsonMode": "object"
    }
  },
  "tasks": {
    "reading_narration": {
      "primary": "anthropic:claude-opus-5",
      "fallbacks": ["openai:<model-id>"],
      "onFailure": "none",
      "shadows": [{ "model": "gemini:<model-id>", "sampleRate": 0.1 }]
    },
    "discussion_reply": { "primary": "anthropic:claude-opus-5" }
  },
  "shadow": { "graceMs": 2000, "persist": false }
}
```

Rules enforced at load: Anthropic model ids must be on the allowlist in `ai/modelIds.ts` and not retired (the same list `src/__tests__/modelIds.test.ts` applies to ids written in code); model keys are `provider:model`; every referenced model exists; at most 3 fallbacks and 3 shadows; a shadow may not also be the primary or a fallback; self-hosted URLs must be `https`; self-hosted key variables must start with `SHAMS_AI_`; `onFailure: "deterministic"` is allowed only for `reading_narration`.

`pricing` is optional. Without it the cost is logged as `null`, never guessed. Fill it from the provider's current price list.

### Enabling a provider

1. `firebase functions:secrets:set OPENAI_API_KEY` (or `GEMINI_API_KEY`, or your `SHAMS_AI_…` key).
2. Add that secret to the `secrets` list of `askWatchOracle` and `discussReading`. This was not done in advance on purpose: binding a secret that does not yet exist makes `firebase deploy` fail.
3. Add the model and the route to `SHAMS_AI_CONFIG`.
4. Shadow it first (below) before making it a fallback or a primary.

## Fallbacks

The primary is tried first, then each fallback in order while the time budget allows (narration: 40 s per attempt, 80 s total; discussion: unchanged 25 s / 30 s with its single validation rewrite). A fallback is skipped if less than 3 s remains. Shadows are never fallbacks.

When every model fails:

- `onFailure: "none"` (default): the reading shows its diagnosis and remedies without prose — current production behaviour.
- `onFailure: "deterministic"`: the contract-built narration (`oracle/narrationFallback.ts`) is served — the same text already used today when a draft fails validation. **Owner decision**: switching it on changes what seekers see during an outage.

## Shadow testing

A shadow model receives the same brief, in parallel with the primary, on a sampled fraction of calls. Its reply is checked against the response contract and scored by the same deterministic validator, then logged (`ai shadow result`) and, if `shadow.persist` is true, stored in Firestore `aiShadowRuns`.

Guarantees, each covered by a test:

- A shadow reply is never returned, never used as a fallback, and never appears in the composition, even when the primary fails.
- A shadow adds no serial latency. Once the primary is done, the response waits at most `graceMs` (default 2 s) and then abandons it.
- A shadow failure, or a failing shadow store, never affects the seeker's reply.
- Discussion rewrites do not run shadows.

Logs carry metrics and validation codes only, never reply text, to keep to the PII rule in `utils/logger.ts`. Stored shadow replies can contain the seeker's name or the matter asked about. Before setting `persist: true`, enable a Firestore TTL policy on `aiShadowRuns.expiresAt` (30 days). Clients cannot read the collection: it falls under the catch-all deny rule.

## Monitoring

Cloud Logging, `jsonPayload.message="ai call"`, fields: `task`, `role` (primary/fallback/shadow), `modelKey`, `provider`, `outcome` (ok, http, timeout, network, malformed, contract, not_configured, abandoned), `status`, `latencyMs`, `inputTokens`, `outputTokens`, `cacheReadTokens`, `cacheWriteTokens`, `usageReported`, `estimatedCostUsd`, `readingId`.

Accounting rules:
- Tokens are normalised across providers: `inputTokens` excludes cache reads and writes.
- A call cut off by a timeout, a dropped connection or shadow abandonment has `usageReported: false` and `estimatedCostUsd: null`. The provider may still bill for work done before the cut-off, so the cost is unknown, not zero. An HTTP error costs 0.
- A reply that fails the response contract still reports the tokens it spent.
- The seeker's discussion charge (`tokensUsed`) is computed exactly as before: input + output + cache-write + cache-read tokens of each served draft. Failed fallback attempts and shadows are never charged (`ai/__tests__/discussionAccounting.test.ts`).

The existing stage messages (`watch oracle narration HTTP error`, `… missing required fields`, `… failed`, `oracle discussion HTTP error`, …) are still logged with the same wording. For a model other than the baseline they also carry `modelKey` and `role`.

Model ids: Anthropic ids are checked against the allowlist both in code (`modelIds.test.ts`) and in configuration (routing.ts). OpenAI, Gemini and self-hosted ids cannot be checked offline. A bad one shows up as `outcome: "http"`, `status: 404` in the `ai call` logs, so shadow a new model before routing seekers to it.

## Verification status

Verified locally on this branch:
- Typecheck, lint (zero warnings), the build, the engine-mirror check and the app typecheck all pass.
- Full functions suite: 812 passed, 2 skipped. This includes the 768-case Watch-RKP regression freeze (fixture file unchanged), verdict invariance, and the unmodified request-shape and rewrite tests.
- 72 orchestration tests covering failures, malformed replies, timeouts and budgets, fallbacks, shadow isolation, accounting, model-id validation, config validation and boundaries.
- Anthropic baseline: the real composers were run on the base commit (#211, `0024fa2`) and on this branch with the same 3 readings and 3 discussions. All 6 captured requests (URL, method, headers, body, abort signal) were byte-identical.

Not verified:
- The OpenAI, Gemini and self-hosted adapters have only been run against mocked responses that match their documented formats, never against the live APIs. Run a shadow on a small sample rate before trusting one.
- Nothing has run on the deployed functions. CI is blocked by the GitHub billing lock.
- A shadow sends the same brief to a second provider: the question, the seeker's name if given, and the reading. Doing that with real seekers is a privacy decision; check it against the privacy policy first.
- Shadow requests still running when a function instance is frozen after it responds may never log.
