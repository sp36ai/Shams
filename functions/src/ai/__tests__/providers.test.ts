/**
 * Provider adapters: the exact request each sends, and how each reply is
 * normalised. The Anthropic request is pinned byte-for-byte to what the
 * composers sent before this layer existed.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../config', () => ({
  ANTHROPIC_API_KEY: { value: () => 'test-key' },
  FUNCTION_OPTS: {},
  ORACLE_FUNCTION_OPTS: {},
}));

import { anthropicProvider, buildAnthropicBody } from '../providers/anthropic';
import { openAiCompatibleProvider, openAiProvider } from '../providers/openai';
import { geminiProvider } from '../providers/gemini';
import type { ModelSpec, ProviderCall, StructuredRequest } from '../types';

const SCHEMA = { type: 'object', properties: { answer: { type: 'string' } }, required: ['answer'] };

const NARRATION_REQ: StructuredRequest = {
  system: 'SYSTEM PROMPT',
  messages: [{ role: 'user', content: 'BRIEF' }],
  schema: SCHEMA,
  schemaName: 'oracle_narration',
  maxTokens: 4096,
  effort: 'low',
  timeoutMs: 1_000,
};

const DISCUSSION_REQ: StructuredRequest = {
  ...NARRATION_REQ,
  system: ['PROMPT', 'BRIEF BLOCK'],
  messages: [
    { role: 'user', content: 'q1' },
    { role: 'assistant', content: 'a1' },
    { role: 'user', content: 'q2' },
  ],
  maxTokens: 2048,
};

const spec = (s: Partial<ModelSpec> & Pick<ModelSpec, 'provider' | 'model'>): ModelSpec => ({
  key: `${s.provider}:${s.model}`,
  enabled: true,
  pricing: null,
  ...s,
});

function capture(response: unknown) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchImpl = ((url: string, init: RequestInit) => {
    calls.push({ url, init });
    return Promise.resolve(new Response(JSON.stringify(response), { status: 200 }));
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

function call(c: Partial<ProviderCall> & Pick<ProviderCall, 'spec' | 'fetchImpl'>): ProviderCall {
  return { request: NARRATION_REQ, apiKey: 'k', signal: new AbortController().signal, ...c };
}

describe('anthropic (baseline) request is unchanged', () => {
  const opus = spec({ provider: 'anthropic', model: 'claude-opus-5' });

  it('narration: same body, key order and headers as the pre-orchestration composer', async () => {
    const legacy = JSON.stringify({
      model: 'claude-opus-5',
      max_tokens: 4096,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: 'SYSTEM PROMPT',
      messages: [{ role: 'user', content: 'BRIEF' }],
    });
    expect(buildAnthropicBody({ spec: opus, request: NARRATION_REQ })).toBe(legacy);

    const { calls, fetchImpl } = capture({ content: [{ type: 'text', text: '{}' }] });
    await anthropicProvider.call(call({ spec: opus, fetchImpl }));
    expect(calls[0]?.url).toBe('https://api.anthropic.com/v1/messages');
    expect(calls[0]?.init.method).toBe('POST');
    expect(calls[0]?.init.headers).toEqual({
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
      'x-api-key': 'k',
    });
    expect(calls[0]?.init.body).toBe(legacy);
  });

  it('discussion: system blocks and turns exactly as before', () => {
    const legacy = JSON.stringify({
      model: 'claude-opus-5',
      max_tokens: 2048,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: [
        { type: 'text', text: 'PROMPT' },
        { type: 'text', text: 'BRIEF BLOCK' },
      ],
      messages: [
        { role: 'user', content: 'q1' },
        { role: 'assistant', content: 'a1' },
        { role: 'user', content: 'q2' },
      ],
    });
    expect(buildAnthropicBody({ spec: opus, request: DISCUSSION_REQ })).toBe(legacy);
  });

  it('normalises usage, including cache tokens', async () => {
    const { fetchImpl } = capture({
      content: [
        { type: 'thinking', thinking: '' },
        { type: 'text', text: '{"a":1}' },
      ],
      stop_reason: 'end_turn',
      usage: {
        input_tokens: 10,
        output_tokens: 20,
        cache_read_input_tokens: 3,
        cache_creation_input_tokens: 4,
      },
    });
    const r = await anthropicProvider.call(call({ spec: opus, fetchImpl }));
    expect(r).toEqual({
      ok: true,
      text: '{"a":1}',
      stopReason: 'end_turn',
      usage: { inputTokens: 10, outputTokens: 20, cacheReadTokens: 3, cacheWriteTokens: 4 },
    });
  });
});

describe('openai', () => {
  const gpt = spec({ provider: 'openai', model: 'gpt-test' });

  it('sends a strict json_schema chat completion with the system prompt first', async () => {
    const { calls, fetchImpl } = capture({
      choices: [{ message: { content: '{"answer":"x"}' }, finish_reason: 'stop' }],
      usage: {
        prompt_tokens: 100,
        completion_tokens: 30,
        prompt_tokens_details: { cached_tokens: 40 },
      },
    });
    const r = await openAiProvider.call(call({ spec: gpt, fetchImpl, request: DISCUSSION_REQ }));
    expect(calls[0]?.url).toBe('https://api.openai.com/v1/chat/completions');
    expect((calls[0]?.init.headers as Record<string, string>).authorization).toBe('Bearer k');
    expect(JSON.parse(calls[0]?.init.body as string)).toEqual({
      model: 'gpt-test',
      messages: [
        { role: 'system', content: 'PROMPT\n\nBRIEF BLOCK' },
        { role: 'user', content: 'q1' },
        { role: 'assistant', content: 'a1' },
        { role: 'user', content: 'q2' },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'oracle_narration', schema: SCHEMA, strict: true },
      },
      max_completion_tokens: 2048,
    });
    expect(r).toEqual({
      ok: true,
      text: '{"answer":"x"}',
      stopReason: 'stop',
      usage: { inputTokens: 60, outputTokens: 30, cacheReadTokens: 40, cacheWriteTokens: 0 },
    });
  });

  it('adds reasoning_effort only for models that support it', async () => {
    const { calls, fetchImpl } = capture({ choices: [{ message: { content: '{}' } }] });
    await openAiProvider.call(call({ spec: { ...gpt, supportsEffort: true }, fetchImpl }));
    expect(
      (JSON.parse(calls[0]?.init.body as string) as Record<string, unknown>).reasoning_effort,
    ).toBe('low');
  });

  it('treats a refusal as a failed attempt', async () => {
    const { fetchImpl } = capture({ choices: [{ message: { content: null, refusal: 'no' } }] });
    const r = await openAiProvider.call(call({ spec: gpt, fetchImpl }));
    expect(r).toMatchObject({ ok: false, kind: 'malformed' });
  });

  it('requires a key', async () => {
    const r = await openAiProvider.call(
      call({ spec: gpt, fetchImpl: vi.fn() as unknown as typeof fetch, apiKey: null }),
    );
    expect(r).toMatchObject({ ok: false, kind: 'not_configured' });
  });
});

describe('openai_compatible (self-hosted)', () => {
  const local = spec({
    provider: 'openai_compatible',
    model: 'llama-test',
    baseUrl: 'https://llm.example.internal/v1/',
    jsonMode: 'object',
  });

  it('posts to its own base URL, in JSON mode, without a key when none is configured', async () => {
    const { calls, fetchImpl } = capture({ choices: [{ message: { content: '{}' } }] });
    const r = await openAiCompatibleProvider.call(call({ spec: local, fetchImpl, apiKey: null }));
    expect(r.ok).toBe(true);
    expect(calls[0]?.url).toBe('https://llm.example.internal/v1/chat/completions');
    expect((calls[0]?.init.headers as Record<string, string>).authorization).toBeUndefined();
    expect(
      (JSON.parse(calls[0]?.init.body as string) as Record<string, unknown>).response_format,
    ).toEqual({
      type: 'json_object',
    });
  });
});

describe('gemini', () => {
  const gem = spec({ provider: 'gemini', model: 'gemini-test' });

  it('sends systemInstruction, model-role turns and a JSON schema', async () => {
    const { calls, fetchImpl } = capture({
      candidates: [
        {
          content: {
            parts: [{ text: 'thinking…', thought: true }, { text: '{"answer":' }, { text: '"x"}' }],
          },
          finishReason: 'STOP',
        },
      ],
      usageMetadata: {
        promptTokenCount: 50,
        candidatesTokenCount: 10,
        thoughtsTokenCount: 5,
        cachedContentTokenCount: 20,
      },
    });
    const r = await geminiProvider.call(call({ spec: gem, fetchImpl, request: DISCUSSION_REQ }));
    expect(calls[0]?.url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent',
    );
    expect((calls[0]?.init.headers as Record<string, string>)['x-goog-api-key']).toBe('k');
    expect(JSON.parse(calls[0]?.init.body as string)).toEqual({
      systemInstruction: { parts: [{ text: 'PROMPT\n\nBRIEF BLOCK' }] },
      contents: [
        { role: 'user', parts: [{ text: 'q1' }] },
        { role: 'model', parts: [{ text: 'a1' }] },
        { role: 'user', parts: [{ text: 'q2' }] },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseJsonSchema: SCHEMA,
        maxOutputTokens: 2048,
      },
    });
    expect(r).toEqual({
      ok: true,
      text: '{"answer":"x"}',
      stopReason: 'STOP',
      usage: { inputTokens: 30, outputTokens: 15, cacheReadTokens: 20, cacheWriteTokens: 0 },
    });
  });
});
