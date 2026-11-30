/**
 * ai/modelIds.ts — the single list of Anthropic model ids this codebase may
 * call, shared by the source guard (src/__tests__/modelIds.test.ts) and the
 * configuration loader (routing.ts), so an id supplied through
 * SHAMS_AI_CONFIG is held to the same rule as one written in code.
 *
 * A retired id 404s and silently drops narration (it has happened twice), so
 * re-check this list against Anthropic's model list before every release.
 * Other providers' ids cannot be checked offline; a bad one shows up as
 * `outcome: "http"`, `status: 404` in the `ai call` usage log.
 */

/** Model ids this codebase is allowed to call. Update deliberately. */
export const ACTIVE_ANTHROPIC_MODEL_IDS: ReadonlySet<string> = new Set([
  'claude-opus-5',
  'claude-sonnet-5',
  'claude-sonnet-4-6',
  'claude-haiku-4-5',
  'claude-haiku-4-5-20251001',
]);

/** Ids known to be retired — called out separately for a clearer failure. */
export const RETIRED_ANTHROPIC_MODEL_IDS: ReadonlySet<string> = new Set([
  'claude-opus-4-1',
  'claude-opus-4-1-20250805',
  'claude-3-7-sonnet-20250219',
  'claude-3-5-haiku-20241022',
  'claude-3-opus-20240229',
  'claude-3-5-sonnet-20241022',
  'claude-3-5-sonnet-20240620',
]);
