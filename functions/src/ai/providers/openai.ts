/**
 * OpenAI Chat Completions adapter. Also serves `openai_compatible` models —
 * self-hosted servers (vLLM, Ollama, LM Studio, TGI, …) that expose the same
 * /chat/completions endpoint at their own base URL.
 *
 * Not yet exercised against the live APIs (no keys in this project). The
 * mocked tests in ai/__tests__/providers.test.ts pin the request and response
 * shapes; run the opt-in live check before routing real traffic here.
 */

import type { AiProvider, ProviderCall, ProviderKind, ProviderResult } from '../types';
import { asRecord, count, postJson, systemAsText } from './http';

export const OPENAI_BASE_URL = 'https://api.openai.com/v1';

export function buildOpenAiBody(c: Pick<ProviderCall, 'spec' | 'request'>): string {
  const { spec, request } = c;
  const responseFormat =
    spec.jsonMode === 'object'
      ? { type: 'json_object' }
      : {
          type: 'json_schema',
          json_schema: { name: request.schemaName, schema: request.schema, strict: true },
        };
  return JSON.stringify({
    model: spec.model,
    messages: [
      { role: 'system', content: systemAsText(request.system) },
      ...request.messages.map(m => ({ role: m.role, content: m.content })),
    ],
    response_format: responseFormat,
    max_completion_tokens: request.maxTokens,
    ...(spec.supportsEffort === true && request.effort !== undefined
      ? { reasoning_effort: request.effort }
      : {}),
  });
}

function makeOpenAiProvider(kind: ProviderKind): AiProvider {
  return {
    kind,
    async call(c: ProviderCall): Promise<ProviderResult> {
      if (kind === 'openai' && c.apiKey === null) {
        return { ok: false, kind: 'not_configured', detail: 'OPENAI_API_KEY not bound' };
      }
      const base = (kind === 'openai' ? OPENAI_BASE_URL : (c.spec.baseUrl ?? '')).replace(
        /\/+$/,
        '',
      );
      if (base.length === 0) {
        return {
          ok: false,
          kind: 'not_configured',
          detail: 'no baseUrl for openai_compatible model',
        };
      }
      const headers: Record<string, string> = { 'content-type': 'application/json' };
      if (c.apiKey !== null) {
        headers.authorization = `Bearer ${c.apiKey}`;
      }

      const res = await postJson(
        c.fetchImpl,
        `${base}/chat/completions`,
        headers,
        buildOpenAiBody(c),
        c.signal,
      );
      if (!res.ok) {
        return res.result;
      }

      const json = asRecord(res.json);
      const choice = asRecord(Array.isArray(json.choices) ? json.choices[0] : undefined);
      const message = asRecord(choice.message);
      const u = asRecord(json.usage);
      const cached = count(asRecord(u.prompt_tokens_details).cached_tokens);
      const usage = {
        inputTokens: Math.max(0, count(u.prompt_tokens) - cached),
        outputTokens: count(u.completion_tokens),
        cacheReadTokens: cached,
        cacheWriteTokens: 0,
      };
      const finish = typeof choice.finish_reason === 'string' ? choice.finish_reason : null;

      if (typeof message.refusal === 'string' && message.refusal.length > 0) {
        return { ok: false, kind: 'malformed', detail: 'model refused', usage };
      }
      return {
        ok: true,
        text: typeof message.content === 'string' ? message.content : '',
        stopReason: finish,
        usage,
      };
    },
  };
}

export const openAiProvider = makeOpenAiProvider('openai');
export const openAiCompatibleProvider = makeOpenAiProvider('openai_compatible');
