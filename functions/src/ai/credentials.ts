/**
 * ai/credentials.ts — where each provider's key comes from. Server-side only.
 *
 * Keys live in Firebase Secret Manager and reach the function as environment
 * variables when bound to it. The mobile app never holds a key and never
 * calls a model provider (ai/__tests__/boundary.test.ts checks src/).
 *
 * ANTHROPIC_API_KEY is bound to askWatchOracle and discussReading today.
 * Enabling another provider is a configuration step, not an engine change:
 *   1. firebase functions:secrets:set OPENAI_API_KEY   (or GEMINI_API_KEY, …)
 *   2. add the secret to those two functions' `secrets` list
 *   3. add the model and route to SHAMS_AI_CONFIG
 * Step 2 is deliberately not done in advance: binding a secret that does not
 * exist yet makes `firebase deploy` fail.
 */

import { ANTHROPIC_API_KEY } from '../config';
import type { ModelSpec } from './types';

/** Self-hosted key variables must carry this prefix, so config cannot point at other secrets. */
export const SELF_HOSTED_KEY_PREFIX = 'SHAMS_AI_';

function nonEmpty(v: string | undefined): string | null {
  return v !== undefined && v.length > 0 ? v : null;
}

export function apiKeyFor(spec: ModelSpec, env: NodeJS.ProcessEnv = process.env): string | null {
  switch (spec.provider) {
    case 'anthropic':
      return nonEmpty(ANTHROPIC_API_KEY.value());
    case 'openai':
      return nonEmpty(env.OPENAI_API_KEY);
    case 'gemini':
      return nonEmpty(env.GEMINI_API_KEY);
    case 'openai_compatible':
      return spec.apiKeyEnv !== undefined && spec.apiKeyEnv.startsWith(SELF_HOSTED_KEY_PREFIX)
        ? nonEmpty(env[spec.apiKeyEnv])
        : null;
  }
}
