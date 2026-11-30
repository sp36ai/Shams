/**
 * Mechanics of the real-output harness, with MOCK model replies. These prove
 * that raw drafts are captured before validation, that rejected drafts are
 * kept, and that each draft is judged against its own reading. They say
 * nothing about what a real model writes.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../config', () => ({
  ANTHROPIC_API_KEY: { value: () => 'test-key' },
  FUNCTION_OPTS: {},
  ORACLE_FUNCTION_OPTS: {},
}));

import {
  harnessCases,
  runOutputHarness,
  summarise,
  extractAnswer,
  PINNED_READINGS,
} from '../outputHarness';

const reply = (answer: string) =>
  new Response(
    JSON.stringify({
      content: [
        {
          type: 'text',
          text: JSON.stringify({ answer, is_new_question: false, conversation_complete: false }),
        },
      ],
    }),
    { status: 200 },
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('case matrix', () => {
  it('covers every pinned reading in both languages with four questions each', () => {
    const cases = harnessCases();
    expect(cases).toHaveLength(Object.keys(PINNED_READINGS).length * 2 * 4);
    expect(new Set(cases.map(c => c.id)).size).toBe(cases.length);
  });
});

describe('extractAnswer', () => {
  it('reads plain and fenced JSON the way the composer does', () => {
    expect(extractAnswer('{"answer":" ہاں "}')).toBe('ہاں');
    expect(extractAnswer('```json\n{"answer":"x"}\n```')).toBe('x');
    expect(extractAnswer('not json')).toBeNull();
  });
});

describe('recording and judging', () => {
  it('keeps a rejected draft, judges it, and shows the seeker nothing', async () => {
    const cases = harnessCases()
      .filter(c => c.reading === 'WAIT' && c.lang === 'ur')
      .slice(0, 1);
    // The first draft is refused by the validator (a certainty claim on an unsettled reading),
    // the rewrite is acceptable. Both raw drafts must be recorded.
    const realFetch = vi
      .fn()
      .mockResolvedValueOnce(reply('یقیناً شادی ہوگی۔'))
      .mockResolvedValueOnce(reply('ابھی صبر کریں، یہ تاخیر ہے انکار نہیں۔'));
    const [record] = await runOutputHarness(cases, realFetch as unknown as typeof fetch);
    expect(record?.drafts).toHaveLength(2);
    expect(record?.drafts[0]).toMatchObject({ attempt: 1, validatorValid: false });
    expect(record?.drafts[0]?.rawText).toContain('یقیناً');
    expect(record?.drafts[1]).toMatchObject({ attempt: 2, validatorValid: true });
    expect(record?.shownToSeeker).toBe('ابھی صبر کریں، یہ تاخیر ہے انکار نہیں۔');
  });

  it('shows the seeker nothing when every draft is refused', async () => {
    const cases = harnessCases()
      .filter(c => c.reading === 'WAIT' && c.lang === 'hi')
      .slice(0, 1);
    const realFetch = vi
      .fn()
      .mockImplementation(() => Promise.resolve(reply('निश्चित रूप से शादी होगी।')));
    const [record] = await runOutputHarness(cases, realFetch as unknown as typeof fetch);
    expect(record?.drafts.every(d => !d.validatorValid)).toBe(true);
    expect(record?.shownToSeeker).toBeNull();
  });

  it('restores the real fetch afterwards', async () => {
    const before = globalThis.fetch;
    const realFetch = vi.fn().mockImplementation(() => Promise.resolve(reply('ابھی صبر کریں۔')));
    await runOutputHarness(harnessCases().slice(0, 1), realFetch as unknown as typeof fetch);
    expect(globalThis.fetch).toBe(before);
  });

  it('summarises the run', async () => {
    const realFetch = vi.fn().mockImplementation(() => Promise.resolve(reply('ابھی صبر کریں۔')));
    const records = await runOutputHarness(
      harnessCases().slice(0, 2),
      realFetch as unknown as typeof fetch,
    );
    expect(summarise(records)).toMatchObject({ cases: 2 });
  });
});
