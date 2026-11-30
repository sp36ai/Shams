/**
 * runAiTask: the primary → fallback chain, failure classification, usage
 * records, and the shadow guarantee (a shadow reply never reaches the caller).
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../config', () => ({
  ANTHROPIC_API_KEY: { value: () => 'test-key' },
  FUNCTION_OPTS: {},
  ORACLE_FUNCTION_OPTS: {},
}));

import { runAiTask, type Acceptance, type ShadowRecord } from '../orchestrator';
import { DEFAULT_AI_CONFIG, parseAiConfig, type AiConfig } from '../routing';
import type { AiCallRecord } from '../usage';
import type { StructuredRequest } from '../types';

interface Reply {
  answer: string;
}

const REQUEST: StructuredRequest = {
  system: 'system prompt',
  messages: [{ role: 'user', content: 'brief' }],
  schema: { type: 'object' },
  schemaName: 'reply',
  maxTokens: 100,
  effort: 'low',
  timeoutMs: 200,
};

const accept = (parsed: unknown): Acceptance<Reply> => {
  const p = parsed as Partial<Reply>;
  return typeof p.answer === 'string' && p.answer.length > 0
    ? { ok: true, value: { answer: p.answer } }
    : { ok: false, detail: 'missing answer', meta: { missing: ['answer'] } };
};

/** Anthropic-shaped success body. */
function anthropicOk(text: string, usage = { input_tokens: 100, output_tokens: 50 }): Response {
  return new Response(
    JSON.stringify({ content: [{ type: 'text', text }], stop_reason: 'end_turn', usage }),
    {
      status: 200,
    },
  );
}

/** OpenAI-shaped success body. */
function openAiOk(text: string): Response {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content: text }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 80, completion_tokens: 20 },
    }),
    { status: 200 },
  );
}

/** A fetch that never answers until aborted. */
function hangingFetch(_url: string | URL | Request, init?: RequestInit): Promise<Response> {
  return new Promise((_, reject) => {
    init?.signal?.addEventListener('abort', () =>
      reject(new DOMException('aborted', 'AbortError')),
    );
  });
}

function config(json: unknown): AiConfig {
  const parsed = parseAiConfig(JSON.stringify(json));
  if (!parsed.ok) {
    throw new Error(parsed.errors.join('; '));
  }
  return parsed.config;
}

const OPENAI_MODEL = {
  provider: 'openai',
  model: 'gpt-test',
  pricing: { inputUsdPerMTok: 1, outputUsdPerMTok: 4 },
};

function harness(cfg: AiConfig, fetchImpl: typeof fetch) {
  const usage: AiCallRecord[] = [];
  const shadows: ShadowRecord[] = [];
  const deps = {
    config: cfg,
    fetchImpl,
    apiKeyFor: () => 'k',
    random: () => 0,
    usageSink: (r: AiCallRecord) => {
      usage.push(r);
    },
    shadowSink: (r: ShadowRecord) => {
      shadows.push(r);
      return Promise.resolve();
    },
  };
  const run = (overrides: Partial<Parameters<typeof runAiTask<Reply>>[0]> = {}) =>
    runAiTask<Reply>({
      task: 'discussion_reply',
      request: REQUEST,
      accept,
      budgetMs: 10_000,
      deps,
      ...overrides,
    });
  return { run, usage, shadows };
}

describe('baseline route', () => {
  it('returns the accepted reply with its usage and estimated cost', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(anthropicOk('{"answer":"Patience."}')));
    const h = harness(DEFAULT_AI_CONFIG, fetchImpl as unknown as typeof fetch);
    const out = await h.run();
    expect(out.value).toEqual({ answer: 'Patience.' });
    expect(out.modelKey).toBe('anthropic:claude-opus-5');
    expect(out.failures).toEqual([]);
    expect(out.onFailure).toBe('none');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(h.usage).toHaveLength(1);
    expect(h.usage[0]).toMatchObject({ role: 'primary', outcome: 'ok', provider: 'anthropic' });
    // 100 × $5/M + 50 × $25/M
    expect(h.usage[0]?.estimatedCostUsd).toBeCloseTo(0.00175, 8);
  });

  it('accepts a fenced JSON reply', async () => {
    const h = harness(DEFAULT_AI_CONFIG, (() =>
      Promise.resolve(anthropicOk('```json\n{"answer":"ok"}\n```'))) as unknown as typeof fetch);
    expect((await h.run()).value).toEqual({ answer: 'ok' });
  });
});

describe('failure classification', () => {
  const cases: Array<[string, typeof fetch, string]> = [
    [
      'HTTP error',
      (() =>
        Promise.resolve(new Response('overloaded', { status: 529 }))) as unknown as typeof fetch,
      'http',
    ],
    [
      'network error',
      (() => Promise.reject(new Error('ECONNRESET'))) as unknown as typeof fetch,
      'network',
    ],
    ['timeout', hangingFetch as unknown as typeof fetch, 'timeout'],
    [
      'non-JSON text',
      (() => Promise.resolve(anthropicOk('{"answer": "unterminated'))) as unknown as typeof fetch,
      'malformed',
    ],
    [
      'empty text',
      (() => Promise.resolve(anthropicOk(''))) as unknown as typeof fetch,
      'malformed',
    ],
    [
      'unparseable body',
      (() => Promise.resolve(new Response('<html>', { status: 200 }))) as unknown as typeof fetch,
      'malformed',
    ],
    [
      'contract violation',
      (() => Promise.resolve(anthropicOk('{"reply":"wrong key"}'))) as unknown as typeof fetch,
      'contract',
    ],
  ];

  it.each(cases)('%s → null value, failure kind recorded', async (_name, fetchImpl, kind) => {
    const h = harness(DEFAULT_AI_CONFIG, fetchImpl);
    const out = await h.run();
    expect(out.value).toBeNull();
    expect(out.failures).toHaveLength(1);
    expect(out.failures[0]?.kind).toBe(kind);
    expect(h.usage[0]?.outcome).toBe(kind);
  });

  it('keeps the HTTP status and body excerpt', async () => {
    const h = harness(DEFAULT_AI_CONFIG, (() =>
      Promise.resolve(new Response('x'.repeat(1000), { status: 503 }))) as unknown as typeof fetch);
    const f = (await h.run()).failures[0];
    expect(f?.status).toBe(503);
    expect(f?.detail).toHaveLength(300);
  });

  it('reports a missing key as not_configured without calling the provider', async () => {
    const fetchImpl = vi.fn();
    const h = harness(DEFAULT_AI_CONFIG, fetchImpl as unknown as typeof fetch);
    const out = await runAiTask<Reply>({
      task: 'discussion_reply',
      request: REQUEST,
      accept,
      budgetMs: 2_000,
      deps: {
        config: DEFAULT_AI_CONFIG,
        fetchImpl: fetchImpl as unknown as typeof fetch,
        apiKeyFor: () => null,
        usageSink: () => undefined,
      },
    });
    expect(out.value).toBeNull();
    expect(out.failures[0]?.kind).toBe('not_configured');
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(h.usage).toHaveLength(0);
  });

  it('never throws, even if the fetch implementation throws synchronously', async () => {
    const h = harness(DEFAULT_AI_CONFIG, (() => {
      throw new Error('boom');
    }) as unknown as typeof fetch);
    const out = await h.run();
    expect(out.value).toBeNull();
    expect(out.failures[0]?.kind).toBe('network');
  });
});

describe('fallback chain', () => {
  const cfg = config({
    models: { 'openai:gpt-test': OPENAI_MODEL },
    tasks: {
      discussion_reply: { primary: 'anthropic:claude-opus-5', fallbacks: ['openai:gpt-test'] },
    },
  });

  it('serves from the fallback when the primary fails, charging only the served attempt', async () => {
    const fetchImpl = vi.fn((url: string) =>
      Promise.resolve(
        url.includes('anthropic')
          ? new Response('down', { status: 500 })
          : openAiOk('{"answer":"from fallback"}'),
      ),
    );
    const h = harness(cfg, fetchImpl as unknown as typeof fetch);
    const out = await h.run();
    expect(out.value).toEqual({ answer: 'from fallback' });
    expect(out.modelKey).toBe('openai:gpt-test');
    expect(out.failures.map(f => f.kind)).toEqual(['http']);
    expect(out.usage).toEqual({
      inputTokens: 80,
      outputTokens: 20,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    });
    expect(h.usage.map(u => `${u.role}:${u.outcome}`)).toEqual(['primary:http', 'fallback:ok']);
  });

  it('does not try a fallback when the budget is spent', async () => {
    const fetchImpl = vi.fn(hangingFetch);
    const h = harness(cfg, fetchImpl as unknown as typeof fetch);
    const out = await h.run({ budgetMs: 250 });
    expect(out.failures.map(f => f.kind)).toEqual(['timeout']);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('skips a disabled model as not_configured', async () => {
    const disabled = config({
      models: { 'openai:gpt-test': { ...OPENAI_MODEL, enabled: false } },
      tasks: {
        discussion_reply: { primary: 'openai:gpt-test', fallbacks: ['anthropic:claude-opus-5'] },
      },
    });
    const h = harness(disabled, (() =>
      Promise.resolve(anthropicOk('{"answer":"baseline"}'))) as unknown as typeof fetch);
    const out = await h.run();
    expect(out.value).toEqual({ answer: 'baseline' });
    expect(out.failures.map(f => f.kind)).toEqual(['not_configured']);
  });
});

describe('shadow testing', () => {
  const cfg = config({
    models: { 'openai:gpt-test': OPENAI_MODEL },
    tasks: {
      discussion_reply: {
        primary: 'anthropic:claude-opus-5',
        shadows: [{ model: 'openai:gpt-test', sampleRate: 1 }],
      },
    },
    shadow: { graceMs: 100 },
  });

  const route = (anthropic: () => Promise<Response>, openai: () => Promise<Response>) =>
    ((url: string, init?: RequestInit) =>
      url.includes('anthropic')
        ? anthropic()
        : openai().then(r =>
            init?.signal?.aborted ? Promise.reject(new Error('aborted')) : r,
          )) as unknown as typeof fetch;

  it('runs the shadow alongside, records it, and returns only the primary reply', async () => {
    const h = harness(
      cfg,
      route(
        () => Promise.resolve(anthropicOk('{"answer":"primary"}')),
        () => Promise.resolve(openAiOk('{"answer":"shadow"}')),
      ),
    );
    const out = await h.run({
      evaluate: r => ({ valid: r.answer !== 'shadow', failureCodes: ['X'] }),
    });
    expect(out.value).toEqual({ answer: 'primary' });
    expect(h.shadows).toHaveLength(1);
    expect(h.shadows[0]).toMatchObject({
      modelKey: 'openai:gpt-test',
      primaryModelKey: 'anthropic:claude-opus-5',
      primaryOk: true,
      outcome: 'ok',
      contractOk: true,
      value: { answer: 'shadow' },
      evaluation: { valid: false, failureCodes: ['X'] },
    });
    expect(h.usage.map(u => u.role).sort()).toEqual(['primary', 'shadow']);
  });

  it('never uses a shadow reply when the primary fails', async () => {
    const h = harness(
      cfg,
      route(
        () => Promise.resolve(new Response('down', { status: 500 })),
        () => Promise.resolve(openAiOk('{"answer":"shadow"}')),
      ),
    );
    const out = await h.run();
    expect(out.value).toBeNull();
    expect(out.modelKey).toBeNull();
    expect(h.shadows[0]).toMatchObject({ primaryOk: false, primaryModelKey: null, outcome: 'ok' });
  });

  it('abandons a slow shadow after the grace period instead of holding the reply', async () => {
    const h = harness(cfg, ((url: string, init?: RequestInit) =>
      url.includes('anthropic')
        ? Promise.resolve(anthropicOk('{"answer":"primary"}'))
        : hangingFetch(url, init)) as unknown as typeof fetch);
    const started = Date.now();
    const out = await h.run();
    expect(out.value).toEqual({ answer: 'primary' });
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(h.shadows[0]?.outcome).toBe('abandoned');
  });

  it('respects the sample rate', async () => {
    const h = harness(
      config({
        models: { 'openai:gpt-test': OPENAI_MODEL },
        tasks: {
          discussion_reply: {
            primary: 'anthropic:claude-opus-5',
            shadows: [{ model: 'openai:gpt-test', sampleRate: 0.1 }],
          },
        },
      }),
      (() => Promise.resolve(anthropicOk('{"answer":"primary"}'))) as unknown as typeof fetch,
    );
    await runAiTask<Reply>({
      task: 'discussion_reply',
      request: REQUEST,
      accept,
      budgetMs: 2_000,
      deps: {
        config: config({
          models: { 'openai:gpt-test': OPENAI_MODEL },
          tasks: {
            discussion_reply: {
              primary: 'anthropic:claude-opus-5',
              shadows: [{ model: 'openai:gpt-test', sampleRate: 0.1 }],
            },
          },
        }),
        fetchImpl: (() =>
          Promise.resolve(anthropicOk('{"answer":"primary"}'))) as unknown as typeof fetch,
        apiKeyFor: () => 'k',
        random: () => 0.5,
        usageSink: () => undefined,
        shadowSink: r => {
          h.shadows.push(r);
          return Promise.resolve();
        },
      },
    });
    expect(h.shadows).toHaveLength(0);
  });

  it('skips shadows when asked (discussion rewrites)', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(anthropicOk('{"answer":"primary"}')));
    const h = harness(cfg, fetchImpl as unknown as typeof fetch);
    await h.run({ runShadows: false });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(h.shadows).toHaveLength(0);
  });

  it('a failing shadow sink does not affect the reply', async () => {
    const out = await runAiTask<Reply>({
      task: 'discussion_reply',
      request: REQUEST,
      accept,
      budgetMs: 2_000,
      deps: {
        config: cfg,
        fetchImpl: route(
          () => Promise.resolve(anthropicOk('{"answer":"primary"}')),
          () => Promise.resolve(openAiOk('{"answer":"shadow"}')),
        ),
        apiKeyFor: () => 'k',
        random: () => 0,
        usageSink: () => undefined,
        shadowSink: () => Promise.reject(new Error('firestore down')),
      },
    });
    expect(out.value).toEqual({ answer: 'primary' });
  });
});

describe('timeout bounds', () => {
  it('each attempt is cut off at its own timeout, and the whole chain stays inside one budget', async () => {
    const cfg = config({
      models: {
        'openai:a': OPENAI_MODEL,
        'openai:b': { ...OPENAI_MODEL, model: 'b' },
      },
      tasks: {
        discussion_reply: {
          primary: 'anthropic:claude-opus-5',
          fallbacks: ['openai:a', 'openai:b'],
        },
      },
    });
    const fetchImpl = vi.fn(hangingFetch);
    const h = harness(cfg, fetchImpl as unknown as typeof fetch);
    const started = Date.now();
    // 3 attempts × 200 ms timeout, budget 10 s: all three run, each times out.
    const out = await h.run();
    const elapsed = Date.now() - started;
    expect(out.failures.map(f => `${f.role}:${f.kind}`)).toEqual([
      'primary:timeout',
      'fallback:timeout',
      'fallback:timeout',
    ]);
    expect(elapsed).toBeGreaterThanOrEqual(3 * 190);
    expect(elapsed).toBeLessThan(3 * 200 + 500);
  });

  it('a fallback never gets more time than the budget has left', async () => {
    const cfg = config({
      models: { 'openai:a': OPENAI_MODEL },
      tasks: { discussion_reply: { primary: 'anthropic:claude-opus-5', fallbacks: ['openai:a'] } },
    });
    let clock = 0;
    const seenTimeouts: number[] = [];
    const out = await runAiTask<Reply>({
      task: 'discussion_reply',
      request: { ...REQUEST, timeoutMs: 25_000 },
      accept,
      budgetMs: 30_000,
      deps: {
        config: cfg,
        now: () => clock,
        apiKeyFor: () => 'k',
        usageSink: () => undefined,
        // The primary "takes" 22 s of the 30 s budget, then fails.
        fetchImpl: ((url: string) => {
          if (url.includes('anthropic')) {
            clock += 22_000;
            return Promise.resolve(new Response('down', { status: 500 }));
          }
          seenTimeouts.push(30_000 - clock);
          return Promise.resolve(openAiOk('{"answer":"late fallback"}'));
        }) as unknown as typeof fetch,
      },
    });
    expect(out.value).toEqual({ answer: 'late fallback' });
    expect(seenTimeouts).toEqual([8_000]);
  });
});

describe('usage accounting', () => {
  it('a timed-out call reports unknown usage and a null cost, never $0', async () => {
    const h = harness(DEFAULT_AI_CONFIG, hangingFetch as unknown as typeof fetch);
    await h.run();
    expect(h.usage[0]).toMatchObject({
      outcome: 'timeout',
      usageReported: false,
      estimatedCostUsd: null,
    });
  });

  it('an HTTP error was not billed: cost 0', async () => {
    const h = harness(DEFAULT_AI_CONFIG, (() =>
      Promise.resolve(new Response('bad', { status: 400 }))) as unknown as typeof fetch);
    await h.run();
    expect(h.usage[0]).toMatchObject({
      outcome: 'http',
      usageReported: false,
      estimatedCostUsd: 0,
    });
  });

  it('a contract failure still reports the tokens it spent', async () => {
    const h = harness(DEFAULT_AI_CONFIG, (() =>
      Promise.resolve(
        anthropicOk('{"nope":1}', { input_tokens: 10, output_tokens: 20 }),
      )) as unknown as typeof fetch);
    await h.run();
    expect(h.usage[0]).toMatchObject({ outcome: 'contract', usageReported: true });
    expect(h.usage[0]?.estimatedCostUsd).toBeCloseTo((10 * 5 + 20 * 25) / 1e6, 10);
  });

  it('an abandoned shadow reports unknown cost', async () => {
    const cfg = config({
      models: { 'openai:gpt-test': OPENAI_MODEL },
      tasks: {
        discussion_reply: {
          primary: 'anthropic:claude-opus-5',
          shadows: [{ model: 'openai:gpt-test', sampleRate: 1 }],
        },
      },
      shadow: { graceMs: 50 },
    });
    const h = harness(cfg, ((url: string, init?: RequestInit) =>
      url.includes('anthropic')
        ? Promise.resolve(anthropicOk('{"answer":"p"}'))
        : hangingFetch(url, init)) as unknown as typeof fetch);
    await h.run();
    const shadow = h.usage.find(u => u.role === 'shadow');
    expect(shadow).toMatchObject({
      outcome: 'abandoned',
      usageReported: false,
      estimatedCostUsd: null,
    });
    expect(h.shadows[0]?.estimatedCostUsd).toBeNull();
  });

  it('a model without pricing reports a null cost but still counts tokens', async () => {
    const cfg = config({
      models: { 'openai:free': { provider: 'openai', model: 'free' } },
      tasks: { discussion_reply: { primary: 'openai:free' } },
    });
    const h = harness(cfg, (() =>
      Promise.resolve(openAiOk('{"answer":"x"}'))) as unknown as typeof fetch);
    await h.run();
    expect(h.usage[0]).toMatchObject({
      outcome: 'ok',
      usageReported: true,
      estimatedCostUsd: null,
    });
    expect(h.usage[0]?.usage.inputTokens).toBe(80);
  });
});
