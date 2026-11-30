/**
 * Configuration: the default is the production baseline, and anything that
 * does not validate falls back to it rather than breaking narration.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../config', () => ({
  ANTHROPIC_API_KEY: { value: () => 'test-key' },
  FUNCTION_OPTS: {},
  ORACLE_FUNCTION_OPTS: {},
}));

import { AI_CONFIG_ENV, DEFAULT_AI_CONFIG, loadAiConfig, parseAiConfig } from '../routing';
import { BASELINE_MODEL_KEY } from '../registry';
import { apiKeyFor } from '../credentials';

const errorsOf = (json: unknown): string[] => {
  const r = parseAiConfig(JSON.stringify(json));
  return r.ok ? [] : r.errors;
};

describe('default configuration', () => {
  it('routes every task to the baseline model with no fallbacks, shadows or deterministic substitution', () => {
    for (const route of Object.values(DEFAULT_AI_CONFIG.tasks)) {
      expect(route).toEqual({
        primary: BASELINE_MODEL_KEY,
        fallbacks: [],
        onFailure: 'none',
        shadows: [],
      });
    }
    expect(DEFAULT_AI_CONFIG.models[BASELINE_MODEL_KEY]?.model).toBe('claude-opus-5');
  });

  it('is used when the variable is unset or blank', () => {
    expect(loadAiConfig({})).toBe(DEFAULT_AI_CONFIG);
    expect(loadAiConfig({ [AI_CONFIG_ENV]: '  ' })).toBe(DEFAULT_AI_CONFIG);
  });

  it('is used when the variable is invalid', () => {
    expect(loadAiConfig({ [AI_CONFIG_ENV]: '{not json' })).toBe(DEFAULT_AI_CONFIG);
    expect(
      loadAiConfig({
        [AI_CONFIG_ENV]: JSON.stringify({
          tasks: { reading_narration: { primary: 'openai:nope' } },
        }),
      }),
    ).toBe(DEFAULT_AI_CONFIG);
  });
});

describe('validation', () => {
  it('accepts a full configuration', () => {
    const r = parseAiConfig(
      JSON.stringify({
        models: {
          'openai:gpt-x': {
            provider: 'openai',
            model: 'gpt-x',
            pricing: { inputUsdPerMTok: 1, outputUsdPerMTok: 2 },
          },
          'gemini:gem-x': { provider: 'gemini', model: 'gem-x' },
          'openai_compatible:llama': {
            provider: 'openai_compatible',
            model: 'llama',
            baseUrl: 'https://llm.example.com/v1',
            apiKeyEnv: 'SHAMS_AI_LLAMA_KEY',
          },
        },
        tasks: {
          reading_narration: {
            primary: 'anthropic:claude-opus-5',
            fallbacks: ['openai:gpt-x'],
            onFailure: 'deterministic',
            shadows: [{ model: 'gemini:gem-x', sampleRate: 0.25 }],
          },
        },
        shadow: { graceMs: 1500, persist: true },
      }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.config.tasks.reading_narration.shadows).toEqual([
        { modelKey: 'gemini:gem-x', sampleRate: 0.25 },
      ]);
      expect(r.config.tasks.discussion_reply.primary).toBe(BASELINE_MODEL_KEY);
      expect(r.config.models['gemini:gem-x']?.pricing).toBeNull();
    }
  });

  it.each([
    ['an unknown model', { tasks: { discussion_reply: { primary: 'openai:missing' } } }],
    [
      'deterministic onFailure on discussions',
      { tasks: { discussion_reply: { primary: BASELINE_MODEL_KEY, onFailure: 'deterministic' } } },
    ],
    [
      'a shadow that also serves the seeker',
      {
        tasks: {
          reading_narration: {
            primary: BASELINE_MODEL_KEY,
            shadows: [{ model: BASELINE_MODEL_KEY, sampleRate: 1 }],
          },
        },
      },
    ],
    [
      'a key that does not match its provider',
      { models: { 'gemini:x': { provider: 'openai', model: 'x' } } },
    ],
    [
      'a self-hosted model without a base URL',
      { models: { 'openai_compatible:x': { provider: 'openai_compatible', model: 'x' } } },
    ],
    [
      'a plain-http base URL',
      {
        models: {
          'openai_compatible:x': {
            provider: 'openai_compatible',
            model: 'x',
            baseUrl: 'http://llm.example.com/v1',
          },
        },
      },
    ],
    [
      'a key variable outside SHAMS_AI_',
      {
        models: {
          'openai_compatible:x': {
            provider: 'openai_compatible',
            model: 'x',
            baseUrl: 'https://llm.example.com/v1',
            apiKeyEnv: 'ANTHROPIC_API_KEY',
          },
        },
      },
    ],
    [
      'a sample rate above 1',
      {
        models: { 'openai:x': { provider: 'openai', model: 'x' } },
        tasks: {
          reading_narration: {
            primary: BASELINE_MODEL_KEY,
            shadows: [{ model: 'openai:x', sampleRate: 2 }],
          },
        },
      },
    ],
    ['an unknown top-level field', { routes: {} }],
    ['an unknown task', { tasks: { classify: { primary: BASELINE_MODEL_KEY } } }],
  ])('rejects %s', (_name, json) => {
    expect(errorsOf(json).length).toBeGreaterThan(0);
  });
});

describe('credentials', () => {
  it('reads only the documented server-side variables', () => {
    const env = { OPENAI_API_KEY: 'o', GEMINI_API_KEY: 'g', SHAMS_AI_LLAMA_KEY: 'l', OTHER: 'x' };
    const base = { enabled: true, pricing: null };
    expect(apiKeyFor({ ...base, key: 'anthropic:a', provider: 'anthropic', model: 'a' }, env)).toBe(
      'test-key',
    );
    expect(apiKeyFor({ ...base, key: 'openai:a', provider: 'openai', model: 'a' }, env)).toBe('o');
    expect(apiKeyFor({ ...base, key: 'gemini:a', provider: 'gemini', model: 'a' }, env)).toBe('g');
    expect(
      apiKeyFor(
        {
          ...base,
          key: 'openai_compatible:a',
          provider: 'openai_compatible',
          model: 'a',
          apiKeyEnv: 'SHAMS_AI_LLAMA_KEY',
        },
        env,
      ),
    ).toBe('l');
    expect(
      apiKeyFor(
        {
          ...base,
          key: 'openai_compatible:a',
          provider: 'openai_compatible',
          model: 'a',
          apiKeyEnv: 'OTHER',
        },
        env,
      ),
    ).toBeNull();
    expect(apiKeyFor({ ...base, key: 'openai:a', provider: 'openai', model: 'a' }, {})).toBeNull();
  });
});

describe('model-id validation', () => {
  const route = (model: string) => ({
    models: { [`anthropic:${model}`]: { provider: 'anthropic', model } },
    tasks: { reading_narration: { primary: `anthropic:${model}` } },
  });

  it('rejects a retired Anthropic id from configuration', () => {
    expect(errorsOf(route('claude-opus-4-1-20250805')).join(' ')).toContain('retired');
  });

  it('rejects an Anthropic id that is not on the allowlist', () => {
    expect(errorsOf(route('claude-opus-4-7')).join(' ')).toContain('allowlist');
  });

  it('accepts an allowlisted Anthropic id', () => {
    expect(errorsOf(route('claude-sonnet-5'))).toEqual([]);
  });

  it('falls back to the baseline when a configured id is retired', () => {
    expect(loadAiConfig({ [AI_CONFIG_ENV]: JSON.stringify(route('claude-3-opus-20240229')) })).toBe(
      DEFAULT_AI_CONFIG,
    );
  });
});
