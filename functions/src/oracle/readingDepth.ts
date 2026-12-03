/**
 * readingDepth.ts — how long a reading is allowed to run (spec v1.1 §4).
 * --------------------------------------------------------------------------
 * Quick 60–120 words, Standard 250–450, Extended 600–900, counted across the
 * three spoken fields. Lengths are ceilings, not targets. The composer tells
 * the model the depth in its brief and CHECKS the ceiling afterwards, but only
 * logs a breach: demoting a valid reading to the fallback over length is a
 * decision for after a live check.
 */

export type ReadingDepth = 'QUICK' | 'STANDARD' | 'EXTENDED';

export const DEFAULT_DEPTH: ReadingDepth = 'STANDARD';

export const DEPTH_WORDS: Readonly<Record<ReadingDepth, { readonly min: number; readonly max: number }>> =
  Object.freeze({
    QUICK: Object.freeze({ min: 60, max: 120 }),
    STANDARD: Object.freeze({ min: 250, max: 450 }),
    EXTENDED: Object.freeze({ min: 600, max: 900 }),
  });

export function wordCount(text: string): number {
  const words = text.trim().match(/\S+/g);
  return words === null ? 0 : words.length;
}

export function withinCeiling(depth: ReadingDepth, text: string): boolean {
  return wordCount(text) <= DEPTH_WORDS[depth].max;
}

/** Standard and Extended readings carry spiritual guidance and the brand seal rules below. */
export function carriesSpiritualGuidance(depth: ReadingDepth): boolean {
  return depth !== 'QUICK';
}
