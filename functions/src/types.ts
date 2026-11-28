/**
 * Public-facing and Firestore document types.
 *
 * IMPORTANT: these deliberately do NOT include the full Chart or Verdict
 * objects. Returning raw chart data or the complete reasoning chain would
 * expose the engine internals. Only the minimal set of fields needed to
 * render the UI is returned.
 */

import type { PlanTier } from './config';

export type VerdictKind =
  | 'YES'
  | 'NO'
  | 'CONDITIONAL'
  | 'DELAYED'
  | 'UNCLEAR'
  | 'PENDING'
  | 'DENIED';
export type LangCode = 'en' | 'ur' | 'hi';

/**
 * Shapes shared by every /readings document. The askOracle response type of
 * the removed Astronomical RKP engine (cusp sub-lords, the five Ruling
 * Planets, KP significator sets, Placidus cusp geometry, the 1–249 horary
 * number) was deleted on 2026-11-29. Readings written by that engine keep
 * those fields in Firestore untouched; nothing reads or writes them now.
 */
export interface ReadingTiming {
  window: 'days' | 'weeks' | 'months' | 'years';
  range: { min: number; max: number };
}

export interface ReadingRemedy {
  planet: string;
  action: string;
  avoid: string;
  zikr?: string;
  charity?: string;
}

export interface ReadingReasoningStep {
  ruleId: string;
  description: string;
  weight: number;
}

/** Response from getQuota. */
export interface QuotaResponse {
  plan: PlanTier;
  used: number;
  limit: number | null; // null = unlimited
  remaining: number | null;
  dayKey: string; // "YYYY-MM-DD" (UTC day)
  planExpiry: string | null; // ISO 8601 or null for free/no expiry
  /** Which pricing rules apply (absent from servers before the coin economy). */
  mode?: 'legacy' | 'coins';
  /** Coins mode: wallet balance in millicoins (1 coin = 1000). */
  balanceMilli?: number;
  /** Coins mode, free plan: when the next free question is available (null = now). */
  nextFreeAt?: string | null;
  /** Coins mode, free plan: price of an extra question, in millicoins. */
  questionCostMilli?: number;
}

/** Firestore /quotas/{userId} document shape. */
export interface QuotaDoc {
  dayKey: string;
  used: number;
  plan: PlanTier;
  planExpiry: string | null;
  /** Coins mode, free plan: ISO time of the last free question (null = never). */
  lastFreeAt?: string | null;
  updatedAt: FirebaseFirestore.Timestamp;
}

/** Firestore /readings/{readingId} document shape. */
export interface ReadingDoc {
  userId: string;
  question: string; // stored server-side; not returned to client via getReading
  questionLang: LangCode;
  category: string;
  verdict: VerdictKind;
  confidence: number;
  narration: Record<LangCode, string>;
  timing?: ReadingTiming;
  remedy: ReadingRemedy | null;
  reasoning: ReadingReasoningStep[];
  createdAt: FirebaseFirestore.Timestamp;
  /**
   * The full watch-oracle composition (diagnosis + protocol + narration),
   * written by askWatchOracle. Typed as unknown so this file stays free of a
   * dependency on the oracle module, and narrowed at the one place that reads it back
   * (discussReading.ts). Absent on readings whose synthesis failed, so a
   * reader must handle its absence rather than assume it.
   */
  watchOracle?: unknown;
  /**
   * PHASE 5F: the frozen `ReadingContract` this reading's narration was
   * validated against at cast time (readingContract.ts) — the same object
   * `composeWatchOracleResponse()` already builds and discards today,
   * persisted verbatim so `discussReading.ts` can validate follow-up
   * replies against genuine ground truth instead of the reduced
   * `verdict`/`confidence` fields above, which do not carry
   * `judgment`'s structural facts (house, sign, direction, retrograde,
   * ruler-relation, reversal) at all. Typed as `unknown` for the same
   * reason as `watchOracle` above, and narrowed at the one place that
   * reads it back. Absent on readings cast before this phase shipped, or
   * whose synthesis failed before the contract was assembled — a reader
   * must handle its absence rather than assume it.
   */
  readingContract?: unknown;
  /**
   * Follow-up turns spent on this reading, capped at DISCUSSION_TURN_LIMIT.
   * Incremented (and refunded on failure) by discussReading.
   */
  discussionTurns?: number;
  /**
   * Set when the oracle closed the conversation about this reading
   * (DiscussReadingResponse.conversationComplete). discussReading declines
   * further follow-ups once it is true.
   */
  discussionClosed?: boolean;
  /**
   * PHASE 2B: which build of the chart/judgment engine produced this
   * reading — see ENGINE_VERSION (engine/primitives/chartBuilder.ts).
   * Previously recorded only on the audit log entry (AuditLogDoc.engineVersion
   * above), which is enough to trace a single incident but not to look up
   * "which readings came from engine version X" starting from the readings
   * themselves. Purely additive metadata — carries no judgment semantics
   * and does not change what any reading computes.
   */
  engineVersion?: string;
}

/** Firestore /trials/{userId} document shape. */
export interface TrialDoc {
  userId: string;
  startedAt: string; // ISO 8601
  expiresAt: string; // ISO 8601 — startedAt + TRIAL_DURATION_DAYS
}

/** Firestore /auditLogs/{logId} document shape. */
export interface AuditLogDoc {
  userId: string;
  action: AuditAction;
  questionHash?: string; // FNV-1a of question text — never raw text
  verdict?: VerdictKind;
  plan?: PlanTier;
  source?: 'callable' | 'http';
  ipAddress?: string;
  ipHash?: string; // SHA-256 hash prefix of caller IP, never raw IP
  userAgent?: string;
  durationMs?: number;
  /**
   * The reading this entry is about, when there is one — the single id a
   * report or support ticket can be traced back to for the full computed
   * result (diagnosis, protocol, narration all live under /readings/{id}).
   * Deliberately not split into separate "response generation" / "remedy
   * selection" ids: one reading is one computation, and readingId already
   * names it completely.
   */
  readingId?: string;
  /** Which build of the chart/judgment engine produced this — see ENGINE_VERSION. */
  engineVersion?: string;
  /** FNV-1a of the verdict object — detects the stored result silently changing underneath its own audit entry. Never a substitute for the full record, which is the reading document itself. */
  resultHash?: string;
  ts: FirebaseFirestore.Timestamp;
}

export type AuditAction =
  | 'oracle_computed'
  | 'quota_exhausted'
  | 'rate_limited'
  | 'auth_failed'
  | 'payment_razorpay_ok'
  | 'payment_razorpay_fail'
  | 'payment_play_ok'
  | 'payment_play_fail'
  | 'plan_upgraded'
  | 'reading_synced'
  | 'reading_deleted'
  | 'discussion_turn';
