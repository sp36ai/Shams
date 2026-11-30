/**
 * Anthropic Messages API adapter — the baseline provider.
 *
 * The request it builds is byte-for-byte the request responseComposer.ts and
 * discussionComposer.ts sent before this layer existed: same URL, same three
 * headers, same body keys in the same order. questionInNarration.test.ts and
 * discussionRewrite.test.ts inspect those requests and pass unmodified, and
 * ai/__tests__/anthropicBaseline.test.ts pins the exact JSON.
 */

import type { AiProvider, ProviderCall, ProviderResult } from '../types';
import { asRecord, count, postJson } from './http';

export const ANTHROPIC_MESSAGES_URL = 'https://api.anthropic.com/v1/messages';

export function buildAnthropicBody(c: Pick<ProviderCall, 'spec' | 'request'>): string {
  const { spec, request } = c;
  return JSON.stringify({
    model: spec.model,
    max_tokens: request.maxTokens,
    output_config: {
      ...(request.effort !== undefined ? { effort: request.effort } : {}),
      format: { type: 'json_schema', schema: request.schema },
    },
    system:
      typeof request.system === 'string'
        ? request.system
        : request.system.map(text => ({ type: 'text', text })),
    messages: request.messages.map(m => ({ role: m.role, content: m.content })),
  });
}

export const anthropicProvider: AiProvider = {
  kind: 'anthropic',
  async call(c: ProviderCall): Promise<ProviderResult> {
    if (c.apiKey === null) {
      return { ok: false, kind: 'not_configured', detail: 'ANTHROPIC_API_KEY not bound' };
    }
    const res = await postJson(
      c.fetchImpl,
      ANTHROPIC_MESSAGES_URL,
      {
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        'x-api-key': c.apiKey,
      },
      buildAnthropicBody(c),
      c.signal,
    );
    if (!res.ok) {
      return res.result;
    }

    const json = asRecord(res.json);
    const content = Array.isArray(json.content) ? json.content : [];
    const textBlock = content
      .map(asRecord)
      .find(b => b.type === 'text' && typeof b.text === 'string');
    const u = asRecord(json.usage);
    return {
      ok: true,
      text: typeof textBlock?.text === 'string' ? textBlock.text : '',
      stopReason: typeof json.stop_reason === 'string' ? json.stop_reason : null,
      usage: {
        inputTokens: count(u.input_tokens),
        outputTokens: count(u.output_tokens),
        cacheReadTokens: count(u.cache_read_input_tokens),
        cacheWriteTokens: count(u.cache_creation_input_tokens),
      },
    };
  },
};
