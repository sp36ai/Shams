/**
 * ai/types.ts — the provider-independent contract for every language model
 * the Oracle may call.
 * --------------------------------------------------------------------------
 * BOUNDARY (non-negotiable): nothing in src/ai/ judges a reading. The
 * Watch-RKP engine has already decided the verdict, diagnosis and remedy
 * protocol before any call here is made; a model only writes prose about a
 * settled result. This directory imports nothing from src/engine/, and a
 * test (ai/__tests__/boundary.test.ts) keeps it that way.
 */

/** Which wire protocol a model speaks. */
export type ProviderKind = 'anthropic' | 'openai' | 'gemini' | 'openai_compatible';

/** The permitted model tasks. Each has its own route (see routing.ts). */
export type AiTask = 'reading_narration' | 'discussion_reply';

export const AI_TASKS: readonly AiTask[] = ['reading_narration', 'discussion_reply'];

export interface AiMessage {
  readonly role: 'user' | 'assistant';
  readonly content: string;
}

export type JsonSchema = Readonly<Record<string, unknown>>;

/**
 * One structured-output request, phrased once and translated by each
 * provider adapter. The caller owns the prompt text; adapters never add to
 * or reword it.
 */
export interface StructuredRequest {
  /**
   * The system prompt. A single string is sent as one string; an array is
   * sent as separate blocks where the provider supports them (Anthropic) and
   * joined with blank lines where it does not.
   */
  readonly system: string | readonly string[];
  readonly messages: readonly AiMessage[];
  /** JSON Schema the reply must satisfy. */
  readonly schema: JsonSchema;
  /** Short identifier for the schema (OpenAI requires one). */
  readonly schemaName: string;
  readonly maxTokens: number;
  /** Reasoning effort, where the model supports it. */
  readonly effort?: 'low' | 'medium' | 'high';
  /** Per-attempt timeout. */
  readonly timeoutMs: number;
}

export interface ModelPricing {
  /** USD per million uncached input tokens. */
  readonly inputUsdPerMTok: number;
  /** USD per million output tokens (including any thinking tokens). */
  readonly outputUsdPerMTok: number;
  readonly cacheReadUsdPerMTok?: number;
  readonly cacheWriteUsdPerMTok?: number;
}

/** A registry entry: one callable model. */
export interface ModelSpec {
  /** Registry key, e.g. "anthropic:claude-opus-5". */
  readonly key: string;
  readonly provider: ProviderKind;
  /** The provider's own model id. */
  readonly model: string;
  /** False keeps the entry in the registry but makes every route skip it. */
  readonly enabled: boolean;
  /** For openai_compatible only: the server's /v1 base URL (https). */
  readonly baseUrl?: string;
  /**
   * For openai_compatible only: the name of the environment variable holding
   * its key, if it needs one. Must start with SHAMS_AI_ (see credentials.ts).
   */
  readonly apiKeyEnv?: string;
  /**
   * How to ask for JSON. "schema" = strict JSON-schema output; "object" =
   * JSON mode only (for self-hosted servers without schema support — the
   * reply is still checked against the contract after it returns).
   */
  readonly jsonMode?: 'schema' | 'object';
  /** OpenAI-style models that accept `reasoning_effort`. */
  readonly supportsEffort?: boolean;
  /** Null when unknown: cost is then reported as null, never guessed. */
  readonly pricing: ModelPricing | null;
}

/** Token counts, normalised so input excludes cache reads and writes. */
export interface TokenUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cacheReadTokens: number;
  readonly cacheWriteTokens: number;
}

export const ZERO_USAGE: TokenUsage = Object.freeze({
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
});

/** Every token billed for a call, the way discussion charging counts them. */
export function totalTokens(u: TokenUsage): number {
  return u.inputTokens + u.outputTokens + u.cacheReadTokens + u.cacheWriteTokens;
}

/**
 * Why an attempt produced nothing usable.
 *  - not_configured: no key for the provider, or the model is unknown/disabled
 *  - timeout:        our own deadline aborted the request
 *  - http:           the provider answered with a non-2xx status
 *  - network:        the request failed before an answer (DNS, reset, …)
 *  - malformed:      the answer had no text, or the text was not JSON
 *  - contract:       JSON parsed but did not meet the Oracle response contract
 */
export type FailureKind =
  | 'not_configured'
  | 'timeout'
  | 'http'
  | 'network'
  | 'malformed'
  | 'contract';

/** What an adapter returns: raw text, or a classified failure. */
export type ProviderResult =
  | {
      readonly ok: true;
      readonly text: string;
      readonly usage: TokenUsage;
      readonly stopReason: string | null;
    }
  | {
      readonly ok: false;
      readonly kind: FailureKind;
      readonly status?: number;
      /** Provider body excerpt or error string — never the prompt. */
      readonly detail: string;
      readonly usage?: TokenUsage;
    };

export interface ProviderCall {
  readonly spec: ModelSpec;
  readonly request: StructuredRequest;
  /** Null for keyless self-hosted servers. */
  readonly apiKey: string | null;
  readonly signal: AbortSignal;
  readonly fetchImpl: typeof fetch;
}

/** The one interface every provider adapter implements. */
export interface AiProvider {
  readonly kind: ProviderKind;
  /** Must never throw: every failure is returned as `ok: false`. */
  call(c: ProviderCall): Promise<ProviderResult>;
}
