/**
 * Oracle Chat Style Spec v1.1 pieces: depth modes, seal rule, code-chosen
 * Divine Name, first-mention planet gloss, restrained imagery, gentle
 * follow-up voice. None of it may touch the engine's judgment.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../config', () => ({
  ANTHROPIC_API_KEY: { value: () => 'test-key' },
  FUNCTION_OPTS: {},
  ORACLE_FUNCTION_OPTS: {},
}));
vi.mock('firebase-functions/v2', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { buildWatchChart } from '../../engine/rkp/watchChart';
import { judgeWatchChart, type DisplayWatchVerdict } from '../../engine/rkp/watchJudgment';
import { classifyQuestion } from '../../engine/kp/rules/questionKeywords';
import { toBoundaryPlanetName } from '../../utils/planetBoundaryName';
import {
  composeWatchOracleResponse,
  NarrationRangeError,
  ORACLE_BRAND_SEAL,
  buildSpeakableText,
  type NarrationFields,
} from '../responseComposer';
import { buildDeterministicFallbackNarration } from '../narrationFallback';
import { agentFirstMentionName } from '../agentNames';
import { DEPTH_WORDS, withinCeiling, withinRange, wordCount } from '../readingDepth';
import { DIVINE_NAMES, VERIFIED_DUAS, VERIFIED_VERSES, selectGuidance } from '../spiritualGuidance';
import { WATCH_ORACLE_SYNTHESIS_PROMPT } from '../../prompts/watchOracleSynthesisPrompt';
import { ORACLE_DISCUSSION_PROMPT } from '../../prompts/oracleDiscussionPrompt';
import type { QuestionType } from '../../engine/kp/rules/houseMatrix';

const QUESTION = 'Will I get the job?';
const MOMENT = '2026-12-03T16:52:00+05:30';

function verdictFor(): DisplayWatchVerdict {
  const raw = judgeWatchChart(buildWatchChart(MOMENT), classifyQuestion(QUESTION));
  return {
    ...raw,
    obstruction: toBoundaryPlanetName(raw.obstruction),
    targetRuler: toBoundaryPlanetName(raw.targetRuler),
    lagnaRuler: toBoundaryPlanetName(raw.lagnaRuler),
  };
}

async function compose(depth?: 'QUICK' | 'STANDARD' | 'EXTENDED') {
  const fetchMock = vi.fn(() => Promise.resolve(new Response('x', { status: 500 })));
  vi.stubGlobal('fetch', fetchMock);
  const out = await composeWatchOracleResponse({
    verdict: verdictFor(),
    question: QUESTION,
    readingId: 'r-style',
    computedAt: new Date('2026-12-03T11:22:00Z'),
    ...(depth !== undefined ? { depth } : {}),
  });
  return { ...out, fetchMock };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('depth modes', () => {
  it('defaults to Standard and tells the model its ceiling', async () => {
    const { composition, fetchMock } = await compose();
    expect(composition.depth).toBe('STANDARD');
    const init = (fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1];
    const body = JSON.parse(init.body) as { messages: Array<{ content: string }> };
    const brief = body.messages[0]?.content ?? '';
    expect(brief).toContain('DEPTH: STANDARD');
    expect(brief).toContain('250 to 450 words');
  });

  it('keeps the engine judgment identical at every depth', async () => {
    const [q, s, e] = await Promise.all([
      compose('QUICK'),
      compose('STANDARD'),
      compose('EXTENDED'),
    ]);
    expect(q.composition.diagnosis).toEqual(s.composition.diagnosis);
    expect(e.composition.diagnosis).toEqual(s.composition.diagnosis);
    expect(q.composition.verdictLabel).toEqual(s.composition.verdictLabel);
    expect(q.composition.contractFingerprint).toBe(s.composition.contractFingerprint);
    expect(e.composition.contractFingerprint).toBe(s.composition.contractFingerprint);
  });

  it('counts words against the ceilings', () => {
    expect(DEPTH_WORDS.QUICK.max).toBe(120);
    expect(DEPTH_WORDS.STANDARD.max).toBe(450);
    expect(DEPTH_WORDS.EXTENDED.min).toBe(500);
    expect(DEPTH_WORDS.EXTENDED.max).toBe(900);
    expect(wordCount('  one two   three ')).toBe(3);
    expect(withinCeiling('QUICK', 'word '.repeat(120))).toBe(true);
    expect(withinCeiling('QUICK', 'word '.repeat(121))).toBe(false);
    expect(withinRange('EXTENDED', 'word '.repeat(499))).toBe(false);
    expect(withinRange('EXTENDED', 'word '.repeat(500))).toBe(true);
    expect(withinRange('EXTENDED', 'word '.repeat(900))).toBe(true);
    expect(withinRange('EXTENDED', 'word '.repeat(901))).toBe(false);
  });
});

describe('signature and spiritual guidance', () => {
  it('uses the approved seal wording on Extended only, none on Quick or Standard', async () => {
    expect(ORACLE_BRAND_SEAL).toBe(
      '✨ These words are unveiled under the banner of Shams al-Asrār, by Astro Sarfaraz. ✨',
    );
    expect(ORACLE_BRAND_SEAL).not.toContain('"');
    expect((await compose('STANDARD')).composition.brandSeal).toBe('');
    expect((await compose('EXTENDED')).composition.brandSeal).toBe(ORACLE_BRAND_SEAL);
    expect((await compose('QUICK')).composition.brandSeal).toBe('');
  });

  it('chooses the Divine Name by code, never the model', () => {
    expect(selectGuidance('STANDARD', 'career', 'NO')?.divineName).toEqual(DIVINE_NAMES.RAZZAQ);
    expect(selectGuidance('STANDARD', 'travel', 'YES')?.divineName).toEqual(DIVINE_NAMES.HAFIZ);
    expect(selectGuidance('STANDARD', 'career', 'DELAYED_YES')?.divineName).toEqual(
      DIVINE_NAMES.SABUR,
    );
    expect(selectGuidance('STANDARD', 'legal', 'YES')?.divineName).toEqual(DIVINE_NAMES.HAKAM);
    expect(selectGuidance('QUICK', 'career', 'YES')).toBeNull();
  });

  it('maps every question type to a Name or an explicit none', () => {
    const types: QuestionType[] = [
      'career',
      'marriage',
      'finance',
      'health',
      'property',
      'travel',
      'legal',
      'education',
      'business',
      'children',
      'lostitem',
      'enemies',
      'spiritual',
      'general',
    ];
    for (const t of types) {
      expect(() => selectGuidance('EXTENDED', t, 'MIXED'), t).not.toThrow();
    }
  });

  it('carries no verse or dua until the owner supplies a verified list', async () => {
    expect(VERIFIED_VERSES).toHaveLength(0);
    expect(VERIFIED_DUAS).toHaveLength(0);
    const g = (await compose('STANDARD')).composition.spiritualGuidance;
    expect(g?.verse).toBeNull();
    expect(g?.dua).toBeNull();
    expect((await compose('QUICK')).composition.spiritualGuidance).toBeNull();
  });
});

describe('planet gloss and voice', () => {
  it('introduces a classical planet with its English name once, and leaves shadow points alone', () => {
    expect(agentFirstMentionName('Mars')).toBe('Mirrikh (Mars)');
    expect(agentFirstMentionName('Saturn')).toBe('Zuhal (Saturn)');
    expect(agentFirstMentionName('Rahu')).toBe('Ras');
    expect(agentFirstMentionName(null)).toBeNull();
  });

  it('restrained imagery: one or two fresh images, no stock phrases', () => {
    expect(WATCH_ORACLE_SYNTHESIS_PROMPT).toMatch(/mystical, elegant and restrained/i);
    expect(WATCH_ORACLE_SYNTHESIS_PROMPT).toMatch(/one or two images/i);
    expect(WATCH_ORACLE_SYNTHESIS_PROMPT).toContain('Mirrikh (Mars)');
    expect(WATCH_ORACLE_SYNTHESIS_PROMPT).toMatch(/Do not reuse an image/i);
  });

  it('gives the follow-up prompt the gentle voice and an invitation, no signature', () => {
    expect(ORACLE_DISCUSSION_PROMPT).toContain('A WISE ELDER, NOT A JUDGE');
    expect(ORACLE_DISCUSSION_PROMPT).toMatch(/gentle line inviting/i);
    expect(ORACLE_DISCUSSION_PROMPT).toMatch(/no signature/i);
    expect(ORACLE_DISCUSSION_PROMPT).toMatch(/Do not change the verdict/);
  });
});

describe('word range: retry once, then stop and report', () => {
  // Validated text is the engine-grounded fallback; repeating its interpretation
  // lengthens a reading without adding any claim.
  async function baseline() {
    const first = await compose('STANDARD');
    return buildDeterministicFallbackNarration(first.contract);
  }
  function padTo(n: NarrationFields, copies: number): NarrationFields {
    return { ...n, interpretation: Array(copies).fill(n.interpretation).join(' ') };
  }
  function reply(n: NarrationFields) {
    return Promise.resolve(
      new Response(
        JSON.stringify({
          content: [{ type: 'text', text: JSON.stringify(n) }],
          stop_reason: 'end',
        }),
        { status: 200 },
      ),
    );
  }
  function compose2(fetchMock: unknown, depth: 'STANDARD' | 'QUICK' = 'STANDARD') {
    vi.stubGlobal('fetch', fetchMock);
    return composeWatchOracleResponse({
      verdict: verdictFor(),
      question: QUESTION,
      readingId: 'r-range',
      computedAt: new Date('2026-12-03T11:22:00Z'),
      depth,
    });
  }

  it('returns an in-range draft on the first attempt without retrying', async () => {
    const base = await baseline();
    let long = padTo(base, 1);
    for (let c = 2; wordCount(buildSpeakableText(long)) < 260 && c < 20; c++) {
      long = padTo(base, c);
    }
    const fetchMock = vi.fn(() => reply(long));
    const out = await compose2(fetchMock);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(wordCount(out.composition.speakableText ?? '')).toBeGreaterThanOrEqual(250);
  });

  it('retries once when the first draft is out of range and uses the second', async () => {
    const base = await baseline();
    let long = padTo(base, 1);
    for (let c = 2; wordCount(buildSpeakableText(long)) < 260 && c < 20; c++) {
      long = padTo(base, c);
    }
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() => reply(base))
      .mockImplementation(() => reply(long));
    const out = await compose2(fetchMock);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(wordCount(out.composition.speakableText ?? '')).toBeGreaterThanOrEqual(250);
  });

  it('stops and reports when the retry is still out of range', async () => {
    const base = await baseline();
    const fetchMock = vi.fn(() => reply(base));
    await expect(compose2(fetchMock)).rejects.toBeInstanceOf(NarrationRangeError);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('stops and reports when the model draft fails validation and the fallback is too short', async () => {
    const bad: NarrationFields = {
      ...(await baseline()),
      rkp_finding: 'Jupiter guarantees a job in 3 days.',
    };
    const fetchMock = vi.fn(() => reply(bad));
    await expect(compose2(fetchMock)).rejects.toBeInstanceOf(NarrationRangeError);
  });

  it('does not stop when synthesis itself produced nothing', async () => {
    const out = await compose('STANDARD');
    expect(out.composition.narration).toBeNull();
  });
});
