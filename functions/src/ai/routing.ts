/**
 * ai/routing.ts — which model serves which task, read from configuration.
 *
 * Configuration is the SHAMS_AI_CONFIG environment variable (JSON), set in
 * functions/.env.<project> and picked up on deploy. Changing a provider,
 * model, fallback or shadow is an edit to that value — never to engine or
 * composer code. When the variable is unset, or does not validate, every
 * task uses the production baseline exactly as before this layer existed.
 *
 * Example (see docs/AI_ORCHESTRATION.md for the full reference):
 *   {
 *     "models": {
 *       "openai:gpt-x": { "provider": "openai", "model": "gpt-x",
 *                         "pricing": { "inputUsdPerMTok": 1, "outputUsdPerMTok": 4 } }
 *     },
 *     "tasks": {
 *       "reading_narration": {
 *         "primary": "anthropic:claude-opus-5",
 *         "shadows": [{ "model": "openai:gpt-x", "sampleRate": 0.1 }]
 *       }
 *     }
 *   }
 */

import { z } from 'zod';

import { logger } from '../utils/logger';
import { BASELINE_MODEL_KEY, BUILTIN_MODELS } from './registry';
import { SELF_HOSTED_KEY_PREFIX } from './credentials';
import { ACTIVE_ANTHROPIC_MODEL_IDS, RETIRED_ANTHROPIC_MODEL_IDS } from './modelIds';
import type { AiTask, ModelSpec } from './types';

export const AI_CONFIG_ENV = 'SHAMS_AI_CONFIG';

/** What happens when every model on a route fails. */
export type OnFailure = 'none' | 'deterministic';

export interface ShadowRoute {
  readonly modelKey: string;
  /** Fraction of calls (0–1) that also run this shadow. */
  readonly sampleRate: number;
}

export interface TaskRoute {
  readonly primary: string;
  /** Tried in order when the primary fails. Shadows are never fallbacks. */
  readonly fallbacks: readonly string[];
  /**
   * reading_narration only. "none" (the baseline) returns no prose when every
   * model fails, and the reading shows its diagnosis and remedies alone.
   * "deterministic" substitutes the contract-built fallback narration
   * (oracle/narrationFallback.ts) — an owner decision.
   */
  readonly onFailure: OnFailure;
  readonly shadows: readonly ShadowRoute[];
}

export interface AiConfig {
  readonly models: Readonly<Record<string, ModelSpec>>;
  readonly tasks: Readonly<Record<AiTask, TaskRoute>>;
  readonly shadow: {
    /** How long the response may wait for shadows once the primary is done. */
    readonly graceMs: number;
    /** Store shadow replies in Firestore (aiShadowRuns) for side-by-side review. */
    readonly persist: boolean;
  };
}

const BASELINE_ROUTE: TaskRoute = Object.freeze({
  primary: BASELINE_MODEL_KEY,
  fallbacks: Object.freeze([]),
  onFailure: 'none',
  shadows: Object.freeze([]),
});

export const DEFAULT_AI_CONFIG: AiConfig = Object.freeze({
  models: BUILTIN_MODELS,
  tasks: Object.freeze({
    reading_narration: BASELINE_ROUTE,
    discussion_reply: BASELINE_ROUTE,
  }),
  shadow: Object.freeze({ graceMs: 2_000, persist: false }),
});

const KEY = z
  .string()
  .regex(/^[a-z0-9_]+:[A-Za-z0-9._\-/]+$/, 'model key must be "provider:model"');

const PricingSchema = z
  .object({
    inputUsdPerMTok: z.number().min(0),
    outputUsdPerMTok: z.number().min(0),
    cacheReadUsdPerMTok: z.number().min(0).optional(),
    cacheWriteUsdPerMTok: z.number().min(0).optional(),
  })
  .strict();

const ModelSchema = z
  .object({
    provider: z.enum(['anthropic', 'openai', 'gemini', 'openai_compatible']),
    model: z.string().min(1).max(200),
    enabled: z.boolean().default(true),
    baseUrl: z
      .string()
      .url()
      .refine(u => u.startsWith('https://'), 'baseUrl must be https')
      .optional(),
    apiKeyEnv: z
      .string()
      .regex(
        new RegExp(`^${SELF_HOSTED_KEY_PREFIX}[A-Z0-9_]+$`),
        `apiKeyEnv must start with ${SELF_HOSTED_KEY_PREFIX}`,
      )
      .optional(),
    jsonMode: z.enum(['schema', 'object']).optional(),
    supportsEffort: z.boolean().optional(),
    pricing: PricingSchema.nullable().default(null),
  })
  .strict()
  .refine(m => m.provider !== 'openai_compatible' || m.baseUrl !== undefined, {
    message: 'openai_compatible models need a baseUrl',
  })
  .refine(m => m.provider !== 'anthropic' || !RETIRED_ANTHROPIC_MODEL_IDS.has(m.model), {
    message: 'retired Anthropic model id (it would 404 and silently drop narration)',
  })
  .refine(m => m.provider !== 'anthropic' || ACTIVE_ANTHROPIC_MODEL_IDS.has(m.model), {
    message: 'Anthropic model id not on the allowlist in ai/modelIds.ts',
  });

const RouteSchema = z
  .object({
    primary: KEY,
    fallbacks: z.array(KEY).max(3).default([]),
    onFailure: z.enum(['none', 'deterministic']).default('none'),
    shadows: z
      .array(z.object({ model: KEY, sampleRate: z.number().min(0).max(1) }).strict())
      .max(3)
      .default([]),
  })
  .strict();

const ConfigSchema = z
  .object({
    models: z.record(KEY, ModelSchema).default({}),
    tasks: z
      .object({
        reading_narration: RouteSchema.optional(),
        discussion_reply: RouteSchema.optional(),
      })
      .strict()
      .default({}),
    shadow: z
      .object({
        graceMs: z.number().int().min(0).max(10_000).default(2_000),
        persist: z.boolean().default(false),
      })
      .strict()
      .default({}),
  })
  .strict();

export type ParsedConfig = { ok: true; config: AiConfig } | { ok: false; errors: string[] };

/** Parse and cross-check a configuration value. Pure; exported for tests. */
export function parseAiConfig(raw: string): ParsedConfig {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (err) {
    return { ok: false, errors: [`not JSON: ${String(err)}`] };
  }
  const parsed = ConfigSchema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map(i => `${i.path.join('.') || '(root)'}: ${i.message}`),
    };
  }

  const models: Record<string, ModelSpec> = { ...BUILTIN_MODELS };
  for (const [key, m] of Object.entries(parsed.data.models)) {
    if (!key.startsWith(`${m.provider}:`)) {
      return { ok: false, errors: [`models.${key}: key must start with "${m.provider}:"`] };
    }
    models[key] = Object.freeze({ key, ...m });
  }

  const errors: string[] = [];
  const tasks = {} as Record<AiTask, TaskRoute>;
  for (const task of ['reading_narration', 'discussion_reply'] as const) {
    const r = parsed.data.tasks[task];
    if (r === undefined) {
      tasks[task] = BASELINE_ROUTE;
      continue;
    }
    if (task === 'discussion_reply' && r.onFailure === 'deterministic') {
      errors.push(
        'tasks.discussion_reply.onFailure: no deterministic reply exists for a discussion',
      );
    }
    const refs = [r.primary, ...r.fallbacks, ...r.shadows.map(s => s.model)];
    for (const ref of refs) {
      if (models[ref] === undefined) {
        errors.push(`tasks.${task}: unknown model "${ref}"`);
      }
    }
    if (r.shadows.some(s => s.model === r.primary || r.fallbacks.includes(s.model))) {
      errors.push(`tasks.${task}: a shadow model may not also serve the seeker on the same route`);
    }
    tasks[task] = Object.freeze({
      primary: r.primary,
      fallbacks: Object.freeze([...r.fallbacks]),
      onFailure: r.onFailure,
      shadows: Object.freeze(
        r.shadows.map(s => Object.freeze({ modelKey: s.model, sampleRate: s.sampleRate })),
      ),
    });
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    config: Object.freeze({
      models: Object.freeze(models),
      tasks: Object.freeze(tasks),
      shadow: Object.freeze({ ...parsed.data.shadow }),
    }),
  };
}

let cached: { raw: string; config: AiConfig } | null = null;

/**
 * The active configuration. An invalid value is logged loudly once and
 * ignored in favour of the baseline — a typo in configuration must never
 * take narration down.
 */
export function loadAiConfig(env: NodeJS.ProcessEnv = process.env): AiConfig {
  const raw = env[AI_CONFIG_ENV] ?? '';
  if (raw.trim().length === 0) {
    return DEFAULT_AI_CONFIG;
  }
  if (cached !== null && cached.raw === raw) {
    return cached.config;
  }
  const parsed = parseAiConfig(raw);
  const config = parsed.ok ? parsed.config : DEFAULT_AI_CONFIG;
  if (!parsed.ok) {
    logger.error('ai config invalid — using the baseline route for every task', {
      errors: parsed.errors.slice(0, 10),
    });
  }
  cached = { raw, config };
  return config;
}
