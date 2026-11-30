/**
 * ai/registry.ts — the models the Oracle is allowed to call.
 *
 * Only the production baseline is built in. Every other model (OpenAI,
 * Gemini, a self-hosted server) is added through configuration
 * (SHAMS_AI_CONFIG, see routing.ts) so model ids and prices can change
 * without a code change. Prices are never guessed: a model without pricing
 * reports its cost as null.
 */

import type { AiProvider, ModelSpec, ProviderKind, TokenUsage } from './types';
import { anthropicProvider } from './providers/anthropic';
import { openAiCompatibleProvider, openAiProvider } from './providers/openai';
import { geminiProvider } from './providers/gemini';

/** The model the Oracle has used in production since Opus 4.1 retired. */
export const BASELINE_MODEL_KEY = 'anthropic:claude-opus-5';

export const BUILTIN_MODELS: Readonly<Record<string, ModelSpec>> = Object.freeze({
  [BASELINE_MODEL_KEY]: Object.freeze({
    key: BASELINE_MODEL_KEY,
    provider: 'anthropic',
    model: 'claude-opus-5',
    enabled: true,
    // Anthropic first-party rates for Claude Opus 5 (USD per million tokens).
    pricing: Object.freeze({
      inputUsdPerMTok: 5,
      outputUsdPerMTok: 25,
      cacheReadUsdPerMTok: 0.5,
      cacheWriteUsdPerMTok: 6.25,
    }),
  }),
});

const PROVIDERS: Readonly<Record<ProviderKind, AiProvider>> = Object.freeze({
  anthropic: anthropicProvider,
  openai: openAiProvider,
  gemini: geminiProvider,
  openai_compatible: openAiCompatibleProvider,
});

export function providerFor(kind: ProviderKind): AiProvider {
  return PROVIDERS[kind];
}

/** Estimated USD cost of one call, or null when the model has no pricing. */
export function estimateCostUsd(spec: ModelSpec, usage: TokenUsage): number | null {
  const p = spec.pricing;
  if (p === null) {
    return null;
  }
  const usd =
    (usage.inputTokens * p.inputUsdPerMTok +
      usage.outputTokens * p.outputUsdPerMTok +
      usage.cacheReadTokens * (p.cacheReadUsdPerMTok ?? p.inputUsdPerMTok) +
      usage.cacheWriteTokens * (p.cacheWriteUsdPerMTok ?? p.inputUsdPerMTok)) /
    1_000_000;
  return Math.round(usd * 1_000_000) / 1_000_000;
}
