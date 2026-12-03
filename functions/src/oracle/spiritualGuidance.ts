/**
 * spiritualGuidance.ts — the Divine Name, chosen by code (spec v1.1 §5).
 * --------------------------------------------------------------------------
 * The model never chooses or writes spiritual content. A Divine Name is picked
 * here by problem type from a fixed table and attached to the composition for
 * the app to show verbatim, exactly like the remedy protocol.
 *
 * VERSES AND DUAS ARE NOT INCLUDED, ON PURPOSE. The spec requires an
 * owner-approved list (source and translation). None exists yet, so `verse`
 * and `dua` are always null and the app shows nothing for them. Nothing is
 * generated, paraphrased or guessed. Adding entries later means extending
 * VERIFIED_VERSES / VERIFIED_DUAS below; selectGuidance() then returns them.
 *
 * ASSUMPTIONS the owner should confirm (the spec's table is by problem type;
 * mapping the engine's question types onto it is mine):
 *   - A Delayed Yes is always Yā Ṣabūr (patience / delay).
 *   - legal has NO Name until the owner lists the justice/court Names.
 */

import type { QuestionType } from '../engine/kp/rules/houseMatrix';
import type { SpecVerdict } from './verdictLabel';
import { carriesSpiritualGuidance, type ReadingDepth } from './readingDepth';

export interface DivineName {
  readonly id: string;
  readonly transliteration: string;
  readonly arabic: string;
  readonly meaning: string;
}

export const DIVINE_NAMES = Object.freeze({
  FATTAH: { id: 'fattah', transliteration: 'Yā Fattāḥ', arabic: 'يا فتاح', meaning: 'The Opener' },
  RAZZAQ: { id: 'razzaq', transliteration: 'Yā Razzāq', arabic: 'يا رزاق', meaning: 'The Provider' },
  HAFIZ: { id: 'hafiz', transliteration: 'Yā Ḥafīẓ', arabic: 'يا حفيظ', meaning: 'The Protector' },
  HADI: { id: 'hadi', transliteration: 'Yā Hādī', arabic: 'يا هادي', meaning: 'The Guide' },
  SABUR: { id: 'sabur', transliteration: 'Yā Ṣabūr', arabic: 'يا صبور', meaning: 'The Patient' },
  LATIF: { id: 'latif', transliteration: 'Yā Laṭīf', arabic: 'يا لطيف', meaning: 'The Gentle, the Subtle' },
} satisfies Record<string, DivineName>);

const NAME_BY_QUESTION_TYPE: Readonly<Record<QuestionType, DivineName | null>> = Object.freeze({
  career: DIVINE_NAMES.RAZZAQ,
  finance: DIVINE_NAMES.RAZZAQ,
  business: DIVINE_NAMES.RAZZAQ,
  property: DIVINE_NAMES.RAZZAQ,
  marriage: DIVINE_NAMES.FATTAH,
  education: DIVINE_NAMES.FATTAH,
  travel: DIVINE_NAMES.HAFIZ,
  enemies: DIVINE_NAMES.HAFIZ,
  health: DIVINE_NAMES.LATIF,
  children: DIVINE_NAMES.LATIF,
  lostitem: DIVINE_NAMES.HADI,
  spiritual: DIVINE_NAMES.HADI,
  general: DIVINE_NAMES.HADI,
  legal: null, // owner to list the justice / court Names
});

/** An owner-verified quotation. Empty until the owner supplies the list. */
export interface VerifiedQuotation {
  readonly id: string;
  readonly arabic: string;
  readonly translation: string;
  readonly reference: string;
}
export const VERIFIED_VERSES: readonly VerifiedQuotation[] = Object.freeze([]);
export const VERIFIED_DUAS: readonly VerifiedQuotation[] = Object.freeze([]);

export interface SpiritualGuidance {
  readonly divineName: DivineName | null;
  readonly verse: VerifiedQuotation | null;
  readonly dua: VerifiedQuotation | null;
}

/** Null for a Quick reading; otherwise the guidance chosen by code. */
export function selectGuidance(
  depth: ReadingDepth,
  questionType: QuestionType,
  verdict: SpecVerdict,
): SpiritualGuidance | null {
  if (!carriesSpiritualGuidance(depth)) {
    return null;
  }
  const divineName =
    verdict === 'DELAYED_YES' ? DIVINE_NAMES.SABUR : (NAME_BY_QUESTION_TYPE[questionType] ?? null);
  return Object.freeze({ divineName, verse: VERIFIED_VERSES[0] ?? null, dua: VERIFIED_DUAS[0] ?? null });
}
