import { DEEPEN_CHIPS } from '../oracleDeepenChips';

describe('DEEPEN_CHIPS', () => {
  it('offers exactly the four approved chips, in order', () => {
    expect(DEEPEN_CHIPS.map(c => c.label)).toEqual([
      'Explore timing',
      'Deeper unveiling',
      'Hidden obstacles',
      'Spiritual guidance',
    ]);
  });

  it('gives each chip a distinct full question and never a verdict', () => {
    const questions = DEEPEN_CHIPS.map(c => c.question);
    expect(new Set(questions).size).toBe(4);
    for (const q of questions) {
      expect(q.endsWith('?')).toBe(true);
      expect(q).not.toMatch(/\b(yes|no|delayed yes|mixed)\b\.?$/i);
    }
  });
});
