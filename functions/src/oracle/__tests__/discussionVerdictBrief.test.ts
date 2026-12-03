/**
 * The follow-up brief speaks the four spec verdicts (owner request, 3 Dec 2026).
 *
 * The label is read from the STORED composition and printed as stored. These
 * tests pin that nothing is recomputed, that older readings keep their legacy
 * line, and that nothing else in the brief moved.
 */
import { describe, expect, it } from 'vitest';
import { buildDiscussionBrief, verdictLineFor, type ReadingGrounding } from '../discussionComposer';
import { ORACLE_DISCUSSION_PROMPT } from '../../prompts/oracleDiscussionPrompt';

function grounding(verdictLabel: unknown, verdict = 'CONDITIONAL'): ReadingGrounding {
  return {
    label: 'the reading',
    question: 'Will the sale complete?',
    verdict,
    confidence: 0.6,
    computedAt: '2026-12-03T10:00:00.000Z',
    narration: null,
    contract: null,
    oracle: {
      narration: null,
      speakableText: null,
      brandSeal: 'seal',
      suggestedQuestions: [],
      ...(verdictLabel === undefined ? {} : { verdictLabel }),
      diagnosis: {
        outcome: 'ESCALATING',
        primaryPattern: 'FAVOURABLE_FLOW',
        secondaryPatterns: [],
        timingPosture: 'WAIT',
        confidence: 0.6,
        obstructingAgent: null,
        rationale: [],
      },
      protocol: { interventionRequired: false, guidance: null, steps: [], rationale: [] },
      contractFingerprint: 'fp',
    } as unknown as ReadingGrounding['oracle'],
  };
}

const MIXED = { verdict: 'MIXED', label: 'Mixed', strength: 'MODERATE' };

describe('follow-up brief verdict line', () => {
  it('shows the stored spec label instead of the legacy history verdict', () => {
    const brief = buildDiscussionBrief([grounding(MIXED)], 'en');
    expect(brief).toContain('Verdict:            Mixed');
    expect(brief).not.toContain('Verdict:            CONDITIONAL');
  });

  it('shows each of the four labels exactly as stored', () => {
    for (const label of ['Yes', 'Delayed Yes', 'Mixed', 'No']) {
      expect(verdictLineFor(grounding({ verdict: 'X', label, strength: 'WEAK' }))).toBe(label);
    }
  });

  it('keeps the legacy verdict for a reading cast before the label existed', () => {
    const brief = buildDiscussionBrief([grounding(undefined, 'DELAYED')], 'en');
    expect(brief).toContain('Verdict:            DELAYED');
  });

  it('never makes up a verdict from an unrecognised stored label', () => {
    expect(verdictLineFor(grounding({ verdict: 'X', label: 'Definitely', strength: 'WEAK' }))).toBe(
      'CONDITIONAL',
    );
  });

  it('does not recompute: the stored label wins even if it disagrees with the outcome', () => {
    // ESCALATING maps to Mixed today; a stored "Yes" must be repeated as stored.
    expect(verdictLineFor(grounding({ verdict: 'YES', label: 'Yes', strength: 'STRONG' }))).toBe(
      'Yes',
    );
  });

  it('changes nothing else in the brief', () => {
    const labelled = buildDiscussionBrief([grounding(MIXED)], 'en');
    const legacy = buildDiscussionBrief([grounding(undefined)], 'en');
    expect(labelled.replace('Mixed', 'CONDITIONAL')).toBe(legacy);
  });

  it('labels each reading in a comparison brief with its own stored verdict', () => {
    const brief = buildDiscussionBrief(
      [
        grounding(MIXED),
        {
          ...grounding({ verdict: 'NO', label: 'No', strength: 'WEAK' }),
          label: 'the other reading',
        },
      ],
      'en',
    );
    expect(brief).toContain('Verdict:            Mixed');
    expect(brief).toContain('Verdict:            No');
  });

  it('tells the model to repeat the stored verdict word and keeps the no-re-judge rule', () => {
    expect(ORACLE_DISCUSSION_PROMPT).toContain('one of Yes, Delayed Yes, Mixed or No');
    expect(ORACLE_DISCUSSION_PROMPT).toContain('Do not change the verdict.');
  });
});
