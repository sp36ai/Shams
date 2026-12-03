/**
 * spiritualGuidance.ts — the Divine Name and any verse or Dua, chosen by code
 * (spec v1.1 §5).
 * --------------------------------------------------------------------------
 * The model never chooses or writes spiritual content. A Divine Name is picked
 * here by problem type from a fixed table, and a verse or Dua is picked from the
 * owner-supplied library (spiritualLibrary.ts) by problem group and verdict.
 * Both are attached to the composition for the app to show verbatim.
 *
 * Only library entries marked `verified: true` are served. The owner's starter
 * list ships entirely unverified pending their text-level review, so `verse`
 * and `dua` stay null until entries are flipped. Nothing is generated.
 *
 * ASSUMPTIONS the owner should confirm:
 *   - A Delayed Yes is always Yā Ṣabūr (patience / delay).
 *   - legal uses Al-Ḥakam (owner's recommendation). Al-Ḥaqq is a second legal
 *     Name the owner supports but the card shows one; Al-ʿAdl is held for the
 *     owner's theological review and is not used.
 *   - Question types outside the owner's six problem groups fall under
 *     "personal hardship" (see PROBLEM_GROUP_BY_QUESTION_TYPE).
 */

import type { QuestionType } from '../engine/kp/rules/houseMatrix';
import type { SpecVerdict } from './verdictLabel';
import { carriesSpiritualGuidance, type ReadingDepth } from './readingDepth';
import {
  LIBRARY_ENTRIES,
  PROBLEM_GROUP_BY_QUESTION_TYPE,
  VERDICT_GUIDANCE_MAP,
  validateEntry,
  type LibraryEntry,
} from './spiritualLibrary';

export interface DivineName {
  readonly id: string;
  readonly transliteration: string;
  readonly arabic: string;
  readonly meaning: string;
}

export const DIVINE_NAMES = Object.freeze({
  FATTAH: { id: 'fattah', transliteration: 'Yā Fattāḥ', arabic: 'يا فتاح', meaning: 'The Opener' },
  RAZZAQ: {
    id: 'razzaq',
    transliteration: 'Yā Razzāq',
    arabic: 'يا رزاق',
    meaning: 'The Provider',
  },
  HAFIZ: { id: 'hafiz', transliteration: 'Yā Ḥafīẓ', arabic: 'يا حفيظ', meaning: 'The Protector' },
  HADI: { id: 'hadi', transliteration: 'Yā Hādī', arabic: 'يا هادي', meaning: 'The Guide' },
  SABUR: { id: 'sabur', transliteration: 'Yā Ṣabūr', arabic: 'يا صبور', meaning: 'The Patient' },
  LATIF: {
    id: 'latif',
    transliteration: 'Yā Laṭīf',
    arabic: 'يا لطيف',
    meaning: 'The Gentle, the Subtle',
  },
  HAKAM: {
    id: 'hakam',
    transliteration: 'Al-Ḥakam',
    arabic: 'الْحَكَمُ',
    meaning: 'The Judge, the One Who Decides',
  },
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
  legal: DIVINE_NAMES.HAKAM,
});

/** A library entry as the app receives it. Always owner-verified. */
export interface VerifiedQuotation {
  readonly id: string;
  readonly arabic: string;
  readonly translation: string;
  readonly translatorOrEdition: string;
  readonly reference: string;
}

/** Kept for callers that read the lists; both are filtered to verified entries. */
export const VERIFIED_VERSES: readonly VerifiedQuotation[] = toQuotations(LIBRARY_ENTRIES, 'verse');
export const VERIFIED_DUAS: readonly VerifiedQuotation[] = toQuotations(LIBRARY_ENTRIES, 'dua');

function toQuotations(
  entries: readonly LibraryEntry[],
  kind: 'verse' | 'dua',
): VerifiedQuotation[] {
  return entries
    .filter(e => e.kind === kind && e.verified && validateEntry(e).length === 0)
    .map(e => ({
      id: e.id,
      arabic: e.arabic,
      translation: e.translation,
      translatorOrEdition: e.translatorOrEdition,
      reference: e.source.reference,
    }));
}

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
  library: readonly LibraryEntry[] = LIBRARY_ENTRIES,
): SpiritualGuidance | null {
  if (!carriesSpiritualGuidance(depth)) {
    return null;
  }
  const divineName =
    verdict === 'DELAYED_YES' ? DIVINE_NAMES.SABUR : (NAME_BY_QUESTION_TYPE[questionType] ?? null);

  const ids = VERDICT_GUIDANCE_MAP[PROBLEM_GROUP_BY_QUESTION_TYPE[questionType]][verdict];
  const served = ids
    .map(id => library.find(e => e.id === id))
    .filter(
      (e): e is LibraryEntry => e !== undefined && e.verified && validateEntry(e).length === 0,
    );
  const verse = toQuotations(served, 'verse')[0] ?? null;
  const dua = toQuotations(served, 'dua')[0] ?? null;

  return Object.freeze({ divineName, verse, dua });
}
