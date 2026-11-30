/**
 * ai/orchestrator.ts — run one model task through its configured route.
 * --------------------------------------------------------------------------
 *   primary ──fail──▶ fallback 1 ──fail──▶ … ──fail──▶ result: null
 *      │                                                (caller applies the
 *      └─ shadows run alongside, sampled; their replies   route's onFailure)
 *         are scored and logged, never returned
 *
 * What this layer does NOT do: decide anything about a reading. The caller
 * passes a finished prompt built from a settled ReadingContract, and its own
 * `accept` check, which enforces the Oracle response contract exactly as it
 * did before providers became pluggable. Every provider's reply goes through
 * that same check, and through the composer's deterministic narration
 * validation afterwards.
 *
 * SHADOW GUARANTEE: a shadow's reply is never returned, never used as a
 * fallback, and never reaches the seeker. The function's return value is
 * built only from the primary/fallback chain; shadow replies go only to the
 * shadow sink (logs, and Firestore when persistence is switched on).
 */

import { logger } from '../utils/logger';
import { apiKeyFor as defaultApiKeyFor } from './credentials';
import { estimateCostUsd, providerFor } from './registry';
import { loadAiConfig, type AiConfig, type OnFailure } from './routing';
import { logUsage, type CallRole, type UsageSink } from './usage';
import {
  ZERO_USAGE,
  type AiTask,
  type FailureKind,
  type ModelSpec,
  type StructuredRequest,
  type TokenUsage,
} from './types';

/** A fallback is only attempted when at least this much of the budget is left. */
export const MIN_FALLBACK_MS = 3_000;

export type Acceptance<T> =
  | { readonly ok: true; readonly value: T }
  | {
      readonly ok: false;
      readonly detail: string;
      readonly meta?: Readonly<Record<string, unknown>>;
    };

export interface AttemptFailure {
  readonly modelKey: string;
  readonly provider: string;
  readonly role: CallRole;
  readonly kind: FailureKind;
  readonly status?: number;
  readonly detail: string;
  readonly meta?: Readonly<Record<string, unknown>>;
  readonly stopReason?: string | null;
}

export interface ShadowEvaluation {
  readonly valid: boolean;
  readonly failureCodes: readonly string[];
}

export interface ShadowRecord {
  readonly task: AiTask;
  readonly modelKey: string;
  readonly primaryModelKey: string | null;
  readonly primaryOk: boolean;
  readonly outcome: 'ok' | FailureKind | 'abandoned';
  readonly contractOk: boolean;
  readonly evaluation: ShadowEvaluation | null;
  /** The shadow's accepted reply. Only ever handed to the shadow sink. */
  readonly value: unknown;
  readonly latencyMs: number;
  readonly usage: TokenUsage;
  readonly estimatedCostUsd: number | null;
  readonly context: Readonly<Record<string, string>>;
}

export type ShadowSink = (record: ShadowRecord) => Promise<void>;

export interface OrchestratorDeps {
  readonly config: AiConfig;
  readonly fetchImpl: typeof fetch;
  readonly now: () => number;
  readonly random: () => number;
  readonly apiKeyFor: (spec: ModelSpec) => string | null;
  readonly usageSink: UsageSink;
  readonly shadowSink: ShadowSink;
}

export interface RunTaskOptions<T> {
  readonly task: AiTask;
  readonly request: StructuredRequest;
  /** The Oracle response contract for this task, applied to every provider's JSON. */
  readonly accept: (parsed: unknown, stopReason: string | null) => Acceptance<T>;
  /** Deterministic validation used to score shadow replies. */
  readonly evaluate?: (value: T) => ShadowEvaluation;
  /** Wall-clock budget for the primary and all fallbacks together. */
  readonly budgetMs: number;
  /** False skips shadows (e.g. on a discussion rewrite). Default true. */
  readonly runShadows?: boolean;
  /** Correlation fields for logs (ids only — never PII). */
  readonly logContext?: Readonly<Record<string, string>>;
  readonly deps?: Partial<OrchestratorDeps>;
}

export interface RunTaskResult<T> {
  /** The accepted reply, or null when every model on the route failed. */
  readonly value: T | null;
  readonly modelKey: string | null;
  /** Usage of the attempt that produced `value` (what the seeker may be charged for). */
  readonly usage: TokenUsage;
  /** Every failed attempt, in order — composers log these with their own messages. */
  readonly failures: readonly AttemptFailure[];
  readonly onFailure: OnFailure;
}

export function stripJsonFence(text: string): string {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed);
  return fenced?.[1] ?? trimmed;
}

/** Default shadow sink: metrics and validity only — reply text never goes to logs. */
export const logShadow: ShadowSink = record => {
  logger.info('ai shadow result', {
    ...record.context,
    task: record.task,
    modelKey: record.modelKey,
    primaryModelKey: record.primaryModelKey,
    primaryOk: record.primaryOk,
    outcome: record.outcome,
    contractOk: record.contractOk,
    validationValid: record.evaluation?.valid ?? null,
    validationFailureCodes: record.evaluation?.failureCodes.slice(0, 10) ?? [],
    latencyMs: record.latencyMs,
    estimatedCostUsd: record.estimatedCostUsd,
  });
  return Promise.resolve();
};

interface AttemptOutcome<T> {
  readonly value: T | null;
  readonly failure: AttemptFailure | null;
  readonly usage: TokenUsage;
  /** False when the provider never reported usage (the call was cut off). */
  readonly usageReported: boolean;
  readonly latencyMs: number;
  readonly estimatedCostUsd: number | null;
}

async function attempt<T>(
  opts: RunTaskOptions<T>,
  deps: OrchestratorDeps,
  modelKey: string,
  role: CallRole,
  timeoutMs: number,
  external?: AbortSignal,
): Promise<AttemptOutcome<T>> {
  const started = deps.now();
  const context = opts.logContext ?? {};
  const spec = deps.config.models[modelKey];
  const fail = (
    f: Omit<AttemptFailure, 'modelKey' | 'provider' | 'role'>,
    reportedUsage?: TokenUsage,
  ) => {
    const latencyMs = Math.round(deps.now() - started);
    const usage = reportedUsage ?? ZERO_USAGE;
    // A request cut off by a timeout or a dropped connection may still have
    // been billed for work done before it ended, and the provider never told
    // us how much: the cost is unknown, not zero. An HTTP error or a request
    // that was never sent costs nothing.
    const costUnknown =
      reportedUsage === undefined && (f.kind === 'timeout' || f.kind === 'network');
    const estimatedCostUsd = spec && !costUnknown ? estimateCostUsd(spec, usage) : null;
    const failure: AttemptFailure = { modelKey, provider: spec?.provider ?? 'unknown', role, ...f };
    if (role !== 'shadow') {
      deps.usageSink(
        {
          task: opts.task,
          role,
          modelKey,
          provider: failure.provider,
          outcome: f.kind,
          ...(f.status !== undefined ? { status: f.status } : {}),
          latencyMs,
          usage,
          usageReported: reportedUsage !== undefined,
          estimatedCostUsd,
          ...(f.stopReason !== undefined ? { stopReason: f.stopReason } : {}),
        },
        context,
      );
    }
    return {
      value: null,
      failure,
      usage,
      usageReported: reportedUsage !== undefined,
      latencyMs,
      estimatedCostUsd,
    };
  };

  if (spec === undefined || !spec.enabled) {
    return fail({ kind: 'not_configured', detail: `model ${modelKey} unknown or disabled` });
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onExternalAbort = () => controller.abort();
  external?.addEventListener('abort', onExternalAbort);

  let result;
  try {
    result = await providerFor(spec.provider).call({
      spec,
      request: opts.request,
      apiKey: deps.apiKeyFor(spec),
      signal: controller.signal,
      fetchImpl: deps.fetchImpl,
    });
  } catch (err) {
    // Adapters must not throw; this is a last line of defence.
    result = { ok: false as const, kind: 'network' as const, detail: String(err) };
  } finally {
    clearTimeout(timer);
    external?.removeEventListener('abort', onExternalAbort);
  }

  if (!result.ok) {
    const kind: FailureKind = timedOut && result.kind === 'network' ? 'timeout' : result.kind;
    return fail(
      {
        kind,
        detail: result.detail,
        ...(result.status !== undefined ? { status: result.status } : {}),
      },
      result.usage,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonFence(result.text));
  } catch (err) {
    return fail(
      { kind: 'malformed', detail: String(err), stopReason: result.stopReason },
      result.usage,
    );
  }

  const accepted = opts.accept(parsed, result.stopReason);
  if (!accepted.ok) {
    return fail(
      {
        kind: 'contract',
        detail: accepted.detail,
        stopReason: result.stopReason,
        ...(accepted.meta !== undefined ? { meta: accepted.meta } : {}),
      },
      result.usage,
    );
  }

  const latencyMs = Math.round(deps.now() - started);
  const estimatedCostUsd = estimateCostUsd(spec, result.usage);
  if (role !== 'shadow') {
    deps.usageSink(
      {
        task: opts.task,
        role,
        modelKey,
        provider: spec.provider,
        outcome: 'ok',
        latencyMs,
        usage: result.usage,
        usageReported: true,
        estimatedCostUsd,
        stopReason: result.stopReason,
      },
      context,
    );
  }
  return {
    value: accepted.value,
    failure: null,
    usage: result.usage,
    usageReported: true,
    latencyMs,
    estimatedCostUsd,
  };
}

function sleep(ms: number): { promise: Promise<void>; cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const promise = new Promise<void>(resolve => {
    timer = setTimeout(resolve, ms);
  });
  return { promise, cancel: () => clearTimeout(timer) };
}

function resolveDeps(partial: Partial<OrchestratorDeps> | undefined): OrchestratorDeps {
  const config = partial?.config ?? loadAiConfig();
  return {
    config,
    fetchImpl:
      partial?.fetchImpl ?? ((...args: Parameters<typeof fetch>) => globalThis.fetch(...args)),
    now: partial?.now ?? (() => Date.now()),
    random: partial?.random ?? Math.random,
    apiKeyFor: partial?.apiKeyFor ?? (spec => defaultApiKeyFor(spec)),
    usageSink: partial?.usageSink ?? logUsage,
    shadowSink: partial?.shadowSink ?? (config.shadow.persist ? persistingShadowSink : logShadow),
  };
}

/** Logs the record, then stores it in Firestore. Loaded lazily so tests and the
 *  default (non-persisting) path never touch firebase-admin. */
const persistingShadowSink: ShadowSink = async record => {
  await logShadow(record);
  const { storeShadowRecord } = await import('./shadowStore');
  await storeShadowRecord(record);
};

async function recordShadows<T>(
  opts: RunTaskOptions<T>,
  deps: OrchestratorDeps,
  finished: ReadonlyArray<{ modelKey: string; out: AttemptOutcome<T>; abandoned: boolean }>,
  primaryModelKey: string | null,
  primaryOk: boolean,
): Promise<void> {
  const context = opts.logContext ?? {};
  for (const { modelKey, out, abandoned } of [...finished]) {
    let evaluation: ShadowEvaluation | null = null;
    if (out.value !== null && opts.evaluate !== undefined) {
      try {
        evaluation = opts.evaluate(out.value);
      } catch (err) {
        evaluation = { valid: false, failureCodes: [`EVALUATE_THREW:${String(err).slice(0, 80)}`] };
      }
    }
    const outcome = abandoned ? 'abandoned' : (out.failure?.kind ?? 'ok');
    deps.usageSink(
      {
        task: opts.task,
        role: 'shadow',
        modelKey,
        provider: deps.config.models[modelKey]?.provider ?? 'unknown',
        outcome,
        latencyMs: out.latencyMs,
        usage: out.usage,
        usageReported: out.usageReported,
        estimatedCostUsd: out.estimatedCostUsd,
      },
      context,
    );
    try {
      await deps.shadowSink({
        task: opts.task,
        modelKey,
        primaryModelKey,
        primaryOk,
        outcome,
        contractOk: out.value !== null,
        evaluation,
        value: out.value,
        latencyMs: out.latencyMs,
        usage: out.usage,
        estimatedCostUsd: out.estimatedCostUsd,
        context,
      });
    } catch (err) {
      logger.warn('ai shadow sink failed', { ...context, modelKey, err: String(err) });
    }
  }
}

export async function runAiTask<T>(opts: RunTaskOptions<T>): Promise<RunTaskResult<T>> {
  const deps = resolveDeps(opts.deps);
  const route = deps.config.tasks[opts.task];
  const start = deps.now();

  // ── Shadows start now, alongside the primary, so they add no serial latency.
  // Each run only collects its outcome; nothing is recorded until the
  // seeker's chain has settled, so every record carries the primary's result.
  const shadowAbort = new AbortController();
  const sampled =
    opts.runShadows === false ? [] : route.shadows.filter(s => deps.random() < s.sampleRate);
  const finished: Array<{ modelKey: string; out: AttemptOutcome<T>; abandoned: boolean }> = [];
  const shadowRuns = sampled.map(async s => {
    const out = await attempt(
      opts,
      deps,
      s.modelKey,
      'shadow',
      opts.request.timeoutMs,
      shadowAbort.signal,
    );
    finished.push({
      modelKey: s.modelKey,
      out,
      abandoned: shadowAbort.signal.aborted && out.failure !== null,
    });
  });

  // ── The seeker's chain: primary, then fallbacks while budget remains.
  const failures: AttemptFailure[] = [];
  let value: T | null = null;
  let modelKey: string | null = null;
  let usage: TokenUsage = ZERO_USAGE;
  const chain = [route.primary, ...route.fallbacks];
  for (let i = 0; i < chain.length; i++) {
    const remaining = opts.budgetMs - (deps.now() - start);
    if (i > 0 && remaining < MIN_FALLBACK_MS) {
      break;
    }
    const key = chain[i] as string;
    const out = await attempt(
      opts,
      deps,
      key,
      i === 0 ? 'primary' : 'fallback',
      Math.max(1, Math.min(opts.request.timeoutMs, remaining)),
    );
    if (out.value !== null) {
      value = out.value;
      modelKey = key;
      usage = out.usage;
      break;
    }
    if (out.failure !== null) {
      failures.push(out.failure);
    }
  }
  // ── Give shadows a short grace, then abandon the rest. Never longer.
  if (shadowRuns.length > 0) {
    const all = Promise.allSettled(shadowRuns);
    const grace = sleep(deps.config.shadow.graceMs);
    await Promise.race([all, grace.promise]);
    grace.cancel();
    shadowAbort.abort();
    const settle = sleep(250);
    await Promise.race([all, settle.promise]);
    settle.cancel();
    await recordShadows(opts, deps, finished, modelKey, value !== null);
  }

  return { value, modelKey, usage, failures, onFailure: route.onFailure };
}
