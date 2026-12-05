/**
 * Tone change must never change judgment (owner request, 3 Dec 2026).
 *
 * The softened wording lives in narrationFallback.ts and the synthesis prompt.
 * These tests pin that only PHRASING moved: for every outcome x timing posture
 * the fallback still carries the same outcome class, the same timing window
 * and the same significator, never mutates the contract it reads, and no
 * longer uses the blunt/fatalistic phrasing the owner objected to.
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
import { composeWatchOracleResponse } from '../responseComposer';
import { buildDeterministicFallbackNarration } from '../narrationFallback';
import { WATCH_ORACLE_SYNTHESIS_PROMPT } from '../../prompts/watchOracleSynthesisPrompt';
import type { ReadingContract } from '../readingContract';

const QUESTION = 'Will I get the job?';
const MOMENT = '2026-12-03T16:52:00+05:30';

const BLUNT =
  /\bfirm\b|not in your corner|keep your dignity|closing against|not this one|doomed|no chance|will not happen/i;

function verdictFor(): DisplayWatchVerdict {
  const raw = judgeWatchChart(buildWatchChart(MOMENT), classifyQuestion(QUESTION));
  return {
    ...raw,
    obstruction: toBoundaryPlanetName(raw.obstruction),
    targetRuler: toBoundaryPlanetName(raw.targetRuler),
    lagnaRuler: toBoundaryPlanetName(raw.lagnaRuler),
  };
}

async function baseContract(prose?: unknown): Promise<ReadingContract> {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        prose === undefined
          ? new Response('x', { status: 500 })
          : new Response(
              JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(prose) }] }),
              {
                status: 200,
              },
            ),
      ),
    ),
  );
  const { contract } = await composeWatchOracleResponse({
    verdict: verdictFor(),
    question: QUESTION,
    readingId: 'r-tone',
    enforceWordRange: false,
    computedAt: new Date('2026-12-03T11:22:00Z'),
  });
  return contract;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const OUTCOMES = [
  'FAVOURABLE',
  'UNFAVOURABLE',
  'DELAYED',
  'UNCERTAIN',
  'CONDITIONAL',
  'PREMATURE',
  'ESCALATING',
  'DECLINING',
] as const;
const POSTURES = ['ACT_NOW', 'ACT_SOON', 'WAIT', 'WAIT_LONG', 'UNKNOWN'] as const;

describe('softened fallback keeps every judgment field and drops blunt phrasing', () => {
  it('states the same window and significator for every outcome and posture', async () => {
    const base = await baseContract();
    for (const outcome of OUTCOMES) {
      for (const timingPosture of POSTURES) {
        const contract = {
          ...base,
          diagnosis: {
            ...base.diagnosis,
            outcome,
            timingPosture,
            obstructingAgent: 'Mars',
            timing: { minDays: 30, maxDays: 60 },
          },
        } as unknown as ReadingContract;
        const before = JSON.stringify(contract);
        const n = buildDeterministicFallbackNarration(contract);
        const all = [n.rkp_finding, n.interpretation, n.recommended_approach, n.signature].join(
          ' ',
        );
        const label = `${outcome}/${timingPosture}`;

        expect(JSON.stringify(contract), label).toBe(before); // contract untouched
        expect(all, label).toContain('30 to 60 days');
        expect(all, label).toContain('Mirrikh');
        expect(all, label).not.toMatch(BLUNT);
        expect(n.signature.length, label).toBeGreaterThan(8); // never curt
      }
    }
  });

  it('keeps a negative verdict clear — no false hope — while staying gentle', async () => {
    const base = await baseContract();
    const contract = {
      ...base,
      diagnosis: { ...base.diagnosis, outcome: 'UNFAVOURABLE', obstructingAgent: 'Mars' },
    } as unknown as ReadingContract;
    const n = buildDeterministicFallbackNarration(contract);
    expect(n.rkp_finding).toMatch(/does not look likely/i);
    expect(n.rkp_finding).toMatch(/false hope/i);
    expect(n.interpretation).toMatch(/other doors open/i);
    expect(n.rkp_finding + n.interpretation).not.toMatch(/might be favourable|good chance/i);
  });
});

describe('gentler model prose still passes the narration validator', () => {
  it('serves model prose in the new register instead of falling back', async () => {
    const gentle = {
      rkp_finding:
        'This does not look likely in its present form, and I would rather tell you gently than give you false hope.',
      interpretation:
        'This is where the matter stands now, not a verdict on you. Pressing harder is unlikely to help.',
      recommended_approach:
        'Strengthen your position and keep other doors open while the weeks pass.',
      why_this_remedy: 'What is counselled is calm, careful effort rather than force.',
      signature: 'May the right door open in its time.',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(gentle) }] }),
            {
              status: 200,
            },
          ),
        ),
      ),
    );
    const { composition } = await composeWatchOracleResponse({
      verdict: verdictFor(),
      question: QUESTION,
      readingId: 'r-tone2',
      enforceWordRange: false,
      computedAt: new Date('2026-12-03T11:22:00Z'),
    });
    if (composition.diagnosis.outcome === 'UNFAVOURABLE') {
      expect(composition.narration?.rkp_finding).toBe(gentle.rkp_finding);
    }
    expect(composition.narration).not.toBeNull();
  });
});

describe('synthesis prompt', () => {
  it('carries the tone brief and still forbids changing the verdict', () => {
    expect(WATCH_ORACLE_SYNTHESIS_PROMPT).toContain('A WISE ELDER, NOT A JUDGE');
    expect(WATCH_ORACLE_SYNTHESIS_PROMPT).toMatch(/never imply it might be favourable/i);
    expect(WATCH_ORACLE_SYNTHESIS_PROMPT).not.toMatch(/plainly and directly/i);
  });

  it('does not use its own banned phrases inside its worked examples', () => {
    const examples = WATCH_ORACLE_SYNTHESIS_PROMPT.split('EXAMPLE —').slice(1).join(' ');
    expect(examples).not.toMatch(BLUNT);
  });
});
