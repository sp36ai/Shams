/**
 * Wire types for the watch oracle composition.
 * --------------------------------------------------------------------------
 * askWatchOracle returns a diagnosis, a remedy protocol and (when synthesis
 * succeeded) the narration. The diagnosis unions are imported from
 * `@astrology/rkp/diagnosis` rather than restated — that module is authored
 * here and mirrored to the server, so it is already the single source of truth
 * for outcome and pattern names.
 *
 * The protocol types below have no such shared home: the remedy library lives
 * only on the server (functions/src/oracle/remedyLibrary.ts), because the APK
 * must not carry the intervention logic. They are mirrored here by hand, and
 * the server's `WatchOracleComposition` is their counterpart.
 */

import type { ImbalancePattern, RkpOutcome, TimingPosture } from '@astrology/rkp/diagnosis';

/** The five levels, in ascending order of claim. */
export type RemedyCategory =
  | 'contemplative'
  | 'devotional'
  | 'astrological'
  | 'behavioral'
  | 'practical';

/**
 * What kind of authority a remedy carries. Surfaced in the UI so a traditional
 * correspondence is never mistaken for a scriptural instruction.
 */
export type EvidenceType = 'scriptural' | 'traditional' | 'astrological' | 'behavioral';

export type RemedyIntensity = 'low' | 'moderate' | 'high';

export interface OracleProtocolStep {
  readonly id: string;
  readonly name: string;
  readonly category: RemedyCategory;
  readonly evidenceType: EvidenceType;
  readonly intensity: RemedyIntensity;
  readonly duration: string | null;
  readonly explanation: string;
  readonly instructions: readonly string[];
  /** True for a forced professional referral, which the card leads with. */
  readonly isEscalation: boolean;
}

/** The prose layer. Null when synthesis failed; the protocol still stands. */
export interface OracleNarration {
  readonly rkp_finding: string;
  readonly interpretation: string;
  readonly recommended_approach: string;
  readonly why_this_remedy: string | null;
  readonly signature: string;
}

export interface OracleQuotation {
  readonly id: string;
  readonly arabic: string;
  readonly translation: string;
  /** Translator or edition, shown with the source so the text can be checked. */
  readonly translatorOrEdition: string;
  readonly reference: string;
}

export interface WatchOracleComposition {
  readonly narration: OracleNarration | null;
  /**
   * PHASE 5H-R: the exact string safe to pass to on-device text-to-speech —
   * server-computed and server-validated (see responseComposer.ts's own
   * comment on this field). `ChatBubble.speakableTextFor()` reads this
   * directly rather than reconstructing it from `narration`'s own fields:
   * `docs/audit/PHASE_5H_RECONNAISSANCE.md` (Finding 5H-1) found that a
   * client-side reconstruction is a claim the per-field validator never
   * checked as a whole. Optional/nullable here for the same cached-reading-
   * compat reason as brandSeal below — a reading composed before this field
   * existed has none, and `speakableTextFor()` falls back to the
   * deterministic verdict headline rather than rebuilding this string
   * itself, which would reopen exactly the gap this field closes.
   */
  readonly speakableText?: string | null;
  /**
   * Fixed closing attribution, identical on every reading and never
   * model-written — the server's counterpart is ORACLE_BRAND_SEAL in
   * functions/src/oracle/responseComposer.ts. Optional here so cached
   * readings written by a build predating this field still satisfy the type.
   */
  readonly brandSeal?: string;
  /**
   * 2–4 follow-up questions this diagnosis actually supports, or none.
   * Deterministic (functions/src/oracle/suggestedQuestions.ts) — never
   * model-written. Optional here for the same cached-reading-compat reason
   * as brandSeal.
   */
  readonly suggestedQuestions?: readonly string[];
  /**
   * The spec verdict — exactly one of Yes, Delayed Yes, Mixed, No — and its
   * strength, derived server-side from the settled outcome
   * (functions/src/oracle/verdictLabel.ts). Optional: readings cast before it
   * existed do not carry it, and the client never derives one itself.
   */
  readonly verdictLabel?: {
    readonly verdict: 'YES' | 'DELAYED_YES' | 'MIXED' | 'NO';
    readonly label: string;
    readonly strength: 'STRONG' | 'MODERATE' | 'WEAK';
  };
  /** Reading depth the server composed at. Absent on older readings. */
  readonly depth?: 'QUICK' | 'STANDARD' | 'EXTENDED';
  /**
   * Divine Name chosen by code (never the model), plus a verified verse or dua
   * once the owner supplies that list. Null for a Quick reading; absent on
   * older readings. The client shows these verbatim and never adds to them.
   */
  readonly spiritualGuidance?: {
    readonly divineName: {
      readonly id: string;
      readonly transliteration: string;
      readonly arabic: string;
      readonly meaning: string;
    } | null;
    readonly verse: OracleQuotation | null;
    readonly dua: OracleQuotation | null;
  } | null;
  readonly diagnosis: {
    readonly outcome: RkpOutcome;
    readonly primaryPattern: ImbalancePattern;
    readonly secondaryPatterns: readonly ImbalancePattern[];
    readonly timingPosture: TimingPosture;
    readonly confidence: number;
    readonly obstructingAgent: string | null;
    readonly rationale: readonly string[];
  };
  readonly protocol: {
    readonly interventionRequired: boolean;
    /** Shown in place of steps when nothing is prescribed. */
    readonly guidance: string | null;
    readonly steps: readonly OracleProtocolStep[];
    readonly rationale: readonly string[];
  };
}
