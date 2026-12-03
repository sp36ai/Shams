import { describe, expect, it } from 'vitest';
import {
  LIBRARY_ENTRIES,
  PROBLEM_GROUP_BY_QUESTION_TYPE,
  VERDICT_GUIDANCE_MAP,
  validateEntry,
  type LibraryEntry,
} from '../spiritualLibrary';
import { DIVINE_NAMES, selectGuidance } from '../spiritualGuidance';
import type { QuestionType } from '../../engine/kp/rules/houseMatrix';

const VERDICTS = ['YES', 'DELAYED_YES', 'MIXED', 'NO'] as const;
const verified = (id: string): LibraryEntry[] =>
  LIBRARY_ENTRIES.filter(e => e.id === id).map(e => ({
    ...e,
    verified: true,
    reviewedBy: 'Owner 2026-12-03',
  }));

describe('owner-supplied library', () => {
  it('holds the nine supplied entries, each complete and sourced', () => {
    expect(LIBRARY_ENTRIES.map(e => e.id)).toEqual([
      'Q-01',
      'Q-02',
      'Q-03',
      'Q-04',
      'Q-05',
      'Q-06',
      'Q-07',
      'Q-08',
      'Q-09',
    ]);
    for (const e of LIBRARY_ENTRIES) {
      expect(validateEntry(e), e.id).toEqual([]);
    }
  });

  it('ships every entry unverified, so nothing is served before the owner reviews it', () => {
    expect(LIBRARY_ENTRIES.every(e => !e.verified)).toBe(true);
    const g = selectGuidance('STANDARD', 'career', 'YES');
    expect(g?.verse).toBeNull();
    expect(g?.dua).toBeNull();
  });

  it('refuses incomplete entries and verified entries without a review', () => {
    const base = LIBRARY_ENTRIES[0]!;
    expect(validateEntry({ ...base, arabic: '' })).toContain('arabic missing');
    expect(validateEntry({ ...base, translation: ' ' })).toContain('translation missing');
    expect(validateEntry({ ...base, translatorOrEdition: '' })).toContain(
      'translator or edition missing',
    );
    expect(validateEntry({ ...base, source: { collection: '', reference: '' } })).toContain(
      'source missing',
    );
    expect(validateEntry({ ...base, suitableVerdicts: [] })).toContain('suitability missing');
    expect(validateEntry({ ...base, verified: true })).toContain(
      'verified without a completed review',
    );
  });

  it('maps every verdict in every group to entries that exist and are suitable', () => {
    for (const [group, byVerdict] of Object.entries(VERDICT_GUIDANCE_MAP)) {
      for (const v of VERDICTS) {
        expect(byVerdict[v].length, `${group}/${v}`).toBeGreaterThan(0);
        for (const id of byVerdict[v]) {
          const e = LIBRARY_ENTRIES.find(x => x.id === id);
          expect(e, id).toBeDefined();
          expect(e!.suitableVerdicts).toContain(v);
        }
      }
    }
  });

  it('serves a reviewed verse by problem group and verdict, with attribution', () => {
    const lib = [...verified('Q-08'), ...verified('Q-09')];
    const g = selectGuidance('STANDARD', 'legal', 'YES', lib);
    expect(g?.verse?.id).toBe('Q-08');
    expect(g?.verse?.translatorOrEdition).toBe('Saheeh International');
    expect(g?.verse?.reference).toContain('4:58');
  });

  it('serves the hadith Dua in its own slot', () => {
    const g = selectGuidance('EXTENDED', 'finance', 'NO', verified('Q-04'));
    expect(g?.dua?.id).toBe('Q-04');
    expect(g?.verse).toBeNull();
  });

  it('never serves guidance on a Quick reading, reviewed or not', () => {
    expect(selectGuidance('QUICK', 'legal', 'YES', verified('Q-08'))).toBeNull();
  });

  it('uses Al-Ḥakam for legal and keeps Delayed Yes on Ṣabūr', () => {
    expect(selectGuidance('STANDARD', 'legal', 'NO')?.divineName).toEqual(DIVINE_NAMES.HAKAM);
    expect(selectGuidance('STANDARD', 'legal', 'DELAYED_YES')?.divineName).toEqual(
      DIVINE_NAMES.SABUR,
    );
  });

  it('places every question type in a problem group', () => {
    const types = Object.keys(PROBLEM_GROUP_BY_QUESTION_TYPE) as QuestionType[];
    expect(types).toHaveLength(14);
  });
});
