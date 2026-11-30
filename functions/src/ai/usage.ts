/**
 * ai/usage.ts — one structured log line per model call.
 *
 * Fields are metrics only: no prompt, question, name or reply text ever
 * reaches the log (utils/logger.ts security rules). Cloud Logging can then
 * chart latency, tokens, errors and estimated cost by task, role and model:
 *   jsonPayload.message="ai call" | group by jsonPayload.modelKey
 */

import { logger } from '../utils/logger';
import type { AiTask, FailureKind, TokenUsage } from './types';

export type CallRole = 'primary' | 'fallback' | 'shadow';

export interface AiCallRecord {
  readonly task: AiTask;
  readonly role: CallRole;
  readonly modelKey: string;
  readonly provider: string;
  readonly outcome: 'ok' | FailureKind | 'abandoned';
  readonly status?: number;
  readonly latencyMs: number;
  readonly usage: TokenUsage;
  /**
   * False when the provider never reported usage — a timeout, a dropped
   * connection or an abandoned shadow. Token fields are then 0 and
   * estimatedCostUsd is null: the provider may still have billed for work
   * done before the cut-off.
   */
  readonly usageReported: boolean;
  /** Null when the model has no pricing, or when usage was never reported. */
  readonly estimatedCostUsd: number | null;
  readonly stopReason?: string | null;
}

export type UsageSink = (record: AiCallRecord, context: Readonly<Record<string, string>>) => void;

export const logUsage: UsageSink = (record, context) => {
  logger.info('ai call', {
    ...context,
    task: record.task,
    role: record.role,
    modelKey: record.modelKey,
    provider: record.provider,
    outcome: record.outcome,
    ...(record.status !== undefined ? { status: record.status } : {}),
    latencyMs: record.latencyMs,
    inputTokens: record.usage.inputTokens,
    outputTokens: record.usage.outputTokens,
    cacheReadTokens: record.usage.cacheReadTokens,
    cacheWriteTokens: record.usage.cacheWriteTokens,
    usageReported: record.usageReported,
    estimatedCostUsd: record.estimatedCostUsd,
    ...(record.stopReason !== undefined ? { stopReason: record.stopReason } : {}),
  });
};
