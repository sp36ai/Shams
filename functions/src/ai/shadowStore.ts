/**
 * ai/shadowStore.ts — keep shadow replies for side-by-side review.
 *
 * Used only when SHAMS_AI_CONFIG sets "shadow": { "persist": true }.
 * Documents go to /aiShadowRuns, which no client can read or write: the
 * catch-all `match /{document=**} { allow ...: if false; }` in
 * firestore.rules covers it, and only the Admin SDK (server) bypasses rules.
 *
 * A shadow reply can repeat the seeker's name or the matter asked about, so
 * each document carries `expiresAt` (30 days). Enable a Firestore TTL policy
 * on aiShadowRuns.expiresAt before switching persistence on.
 */

import { db, FieldValue } from '../utils/admin';
import type { ShadowRecord } from './orchestrator';
import { totalTokens } from './types';

export const SHADOW_COLLECTION = 'aiShadowRuns';
export const SHADOW_RETENTION_DAYS = 30;

export async function storeShadowRecord(record: ShadowRecord): Promise<void> {
  const expiresAt = new Date(Date.now() + SHADOW_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  await db.collection(SHADOW_COLLECTION).add({
    task: record.task,
    modelKey: record.modelKey,
    primaryModelKey: record.primaryModelKey,
    primaryOk: record.primaryOk,
    outcome: record.outcome,
    contractOk: record.contractOk,
    validationValid: record.evaluation?.valid ?? null,
    validationFailureCodes: record.evaluation?.failureCodes ?? [],
    reply: record.value === null ? null : JSON.stringify(record.value),
    latencyMs: record.latencyMs,
    totalTokens: totalTokens(record.usage),
    estimatedCostUsd: record.estimatedCostUsd,
    readingId: record.context.readingId ?? null,
    createdAt: FieldValue.serverTimestamp(),
    expiresAt,
  });
}
