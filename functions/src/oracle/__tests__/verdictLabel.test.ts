import { describe, expect, it } from 'vitest';
import type { RkpOutcome } from '../../engine/rkp/diagnosis';
import type { Confidence } from '../../engine/rkp/watchJudgment';
import { SPEC_VERDICT_LABEL, toVerdictLabel, type SpecVerdict } from '../verdictLabel';

const APPROVED: Readonly<Record<RkpOutcome, SpecVerdict>> = {
  FAVOURABLE: 'YES',
  ESCALATING: 'YES',
  DELAYED: 'DELAYED_YES',
  PREMATURE: 'DELAYED_YES',
  DECLINING: 'DELAYED_YES',
  CONDITIONAL: 'MIXED',
  UNCERTAIN: 'MIXED',
  UNFAVOURABLE: 'NO',
};
const OUTCOMES = Object.keys(APPROVED) as RkpOutcome[];
const CONFIDENCES: Confidence[] = ['VERY_HIGH', 'HIGH', 'MODERATE', 'LOW', 'UNCERTAIN'];

describe('toVerdictLabel', () => {
  it('maps every outcome to the owner-approved verdict at every confidence', () => {
    for (const o of OUTCOMES) {
      for (const c of CONFIDENCES) {
        expect(toVerdictLabel(o, c).verdict, `${o}/${c}`).toBe(APPROVED[o]);
      }
    }
  });

  it('uses exactly the four spec labels', () => {
    expect(Object.values(SPEC_VERDICT_LABEL).sort()).toEqual(['Delayed Yes', 'Mixed', 'No', 'Yes']);
    for (const o of OUTCOMES) {
      expect(Object.values(SPEC_VERDICT_LABEL)).toContain(toVerdictLabel(o, 'HIGH').label);
    }
  });

  it('collapses the five confidence bands to three strengths', () => {
    const s = (c: Confidence) => toVerdictLabel('FAVOURABLE', c).strength;
    expect([s('VERY_HIGH'), s('HIGH')]).toEqual(['STRONG', 'STRONG']);
    expect(s('MODERATE')).toBe('MODERATE');
    expect([s('LOW'), s('UNCERTAIN')]).toEqual(['WEAK', 'WEAK']);
  });

  it('never speaks an unsettled chart with more than weak assurance', () => {
    for (const c of CONFIDENCES) {
      expect(toVerdictLabel('UNCERTAIN', c).strength).toBe('WEAK');
    }
  });

  it('never presents a delay or a negative as a plain Yes', () => {
    for (const c of CONFIDENCES) {
      expect(toVerdictLabel('DELAYED', c).verdict).not.toBe('YES');
      expect(toVerdictLabel('UNFAVOURABLE', c).verdict).toBe('NO');
    }
  });

  it('is deterministic and frozen', () => {
    const a = toVerdictLabel('CONDITIONAL', 'MODERATE');
    expect(toVerdictLabel('CONDITIONAL', 'MODERATE')).toEqual(a);
    expect(Object.isFrozen(a)).toBe(true);
  });
});
