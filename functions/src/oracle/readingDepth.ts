/**
 * readingDepth.ts — how long a reading is allowed to run (spec v1.1 §4).
 * --------------------------------------------------------------------------
 * Quick 60–120 words, Standard 250–450, Extended 500–900, counted across the
 * three spoken fields. Per Oracle Style Specification V1.1 both bounds are
 * binding and a reading is never padded to reach a minimum. The composer tells
 * the model the range in its brief and CHECKS both bounds afterwards, but only
 * logs a breach: how a breach is enforced (retry, stop and report) is an open
 * owner decision, so no valid reading is demoted over length yet.
 */

export type ReadingDepth = 'QUICK' | 'STANDARD' | 'EXTENDED';

export const DEFAULT_DEPTH: ReadingDepth = 'STANDARD';

export const DEPTH_WORDS: Readonly<
  Record<ReadingDepth, { readonly min: number; readonly max: number }>
> = Object.freeze({
  QUICK: Object.freeze({ min: 60, max: 120 }),
  STANDARD: Object.freeze({ min: 250, max: 450 }),
  EXTENDED: Object.freeze({ min: 500, max: 900 }),
});

export function wordCount(text: string): number {
  const words = text.trim().match(/\S+/g);
  return words === null ? 0 : words.length;
}

export function withinCeiling(depth: ReadingDepth, text: string): boolean {
  return wordCount(text) <= DEPTH_WORDS[depth].max;
}

/** Both bounds of the tier's range, inclusive (spec V1.1: both binding). */
export function withinRange(depth: ReadingDepth, text: string): boolean {
  const n = wordCount(text);
  return n >= DEPTH_WORDS[depth].min && n <= DEPTH_WORDS[depth].max;
}

/** Standard and Extended readings may carry spiritual guidance; only Extended carries the brand seal. */
export function carriesSpiritualGuidance(depth: ReadingDepth): boolean {
  return depth !== 'QUICK';
}
