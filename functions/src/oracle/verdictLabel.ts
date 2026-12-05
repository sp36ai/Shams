/**
 * verdictLabel.ts — the four spec verdicts, derived from the engine's output.
 * --------------------------------------------------------------------------
 * Oracle Chat Style Spec v1.1 §3 speaks of exactly four verdicts: Yes,
 * Delayed Yes, Mixed, No. The engine does not emit those; it settles one of
 * six states, which diagnose() refines into one of eight outcomes. This file
 * is the owner-approved mapping (3 Dec 2026) from outcome to verdict, and
 * from the engine's own Confidence band to a strength word.
 *
 * It is a pure, presentational lookup in the composer layer. It performs no
 * judgment: it reads the settled outcome and confidence and relabels them, so
 * the same contract always yields the same label and nothing here can move
 * the engine's verdict. It adds no thresholds of its own.
 *
 * Not yet wired into the prompt, validator, fallback, badge or share text:
 * those are separate, separately approved steps.
 */

import type { RkpOutcome } from '../engine/rkp/diagnosis';
import type { Confidence } from '../engine/rkp/watchJudgment';

export type SpecVerdict = 'YES' | 'DELAYED_YES' | 'MIXED' | 'NO';
export type SpecStrength = 'STRONG' | 'MODERATE' | 'WEAK';

/** The label shown to the seeker — exactly these four, never a percentage. */
export const SPEC_VERDICT_LABEL: Readonly<Record<SpecVerdict, string>> = Object.freeze({
  YES: 'Yes',
  DELAYED_YES: 'Delayed Yes',
  MIXED: 'Mixed',
  NO: 'No',
});

/**
 * Approved mapping, outcome → verdict.
 *   - CONDITIONAL is Mixed: a positive state with something standing in the
 *     way helps and blocks at once.
 *   - ESCALATING and DECLINING are Mixed (owner decision, 3 Dec 2026): a matter
 *     gaining or losing strength is not a settled outcome, so neither is
 *     presented as a Yes or a Delayed Yes. Only the engine's own FAVOURABLE
 *     outcome is a plain Yes. Revising this needs a new owner decision.
 */
const OUTCOME_VERDICT: Readonly<Record<RkpOutcome, SpecVerdict>> = Object.freeze({
  FAVOURABLE: 'YES',
  ESCALATING: 'MIXED',
  DELAYED: 'DELAYED_YES',
  PREMATURE: 'DELAYED_YES',
  DECLINING: 'MIXED',
  CONDITIONAL: 'MIXED',
  UNCERTAIN: 'MIXED',
  UNFAVOURABLE: 'NO',
});

/** The engine's own five bands, collapsed to three. No new thresholds. */
const CONFIDENCE_STRENGTH: Readonly<Record<Confidence, SpecStrength>> = Object.freeze({
  VERY_HIGH: 'STRONG',
  HIGH: 'STRONG',
  MODERATE: 'MODERATE',
  LOW: 'WEAK',
  UNCERTAIN: 'WEAK',
});

export interface VerdictLabel {
  readonly verdict: SpecVerdict;
  readonly label: string;
  readonly strength: SpecStrength;
}

/**
 * The spec verdict and strength for a settled reading.
 *
 * An UNCERTAIN outcome is always Weak: the chart has not settled, so it is
 * never spoken with more assurance than "mixed signs, unsettled", whatever
 * band the raw score happened to fall in.
 */
export function toVerdictLabel(outcome: RkpOutcome, confidence: Confidence): VerdictLabel {
  const verdict = OUTCOME_VERDICT[outcome];
  const strength = outcome === 'UNCERTAIN' ? 'WEAK' : CONFIDENCE_STRENGTH[confidence];
  return Object.freeze({ verdict, label: SPEC_VERDICT_LABEL[verdict], strength });
}

/**
 * How each verdict reads when spoken in the opening. "Delayed Yes" is matched
 * before "Yes" can: a delayed yes must be said as one, never as a plain yes.
 */
const VERDICT_WORD: Readonly<Record<SpecVerdict, RegExp>> = Object.freeze({
  YES: /\byes\b/i,
  DELAYED_YES: /\bdelayed yes\b/i,
  MIXED: /\bmixed\b/i,
  NO: /\bno\b/i,
});

/** The first two sentences of `text` — "the first two lines" of spec §3. */
function firstTwoSentences(text: string): string {
  const parts = text.match(/[^.!?…]+[.!?…]*/g) ?? [text];
  return parts.slice(0, 2).join(' ');
}

/** Whether the seeker is told the verdict word within the first two sentences. */
export function verdictWordInOpening(verdict: SpecVerdict, text: string): boolean {
  return VERDICT_WORD[verdict].test(firstTwoSentences(text));
}
