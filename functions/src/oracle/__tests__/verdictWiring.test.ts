/**
 * The four-verdict label wired into the composer (spec v1.1 §3):
 * the brief names it, the composition carries it, the fallback speaks it, and
 * a model reply that omits it is served (logged, not demoted).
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
import { toVerdictLabel, verdictWordInOpening } from '../verdictLabel';
import type { RkpOutcome } from '../../engine/rkp/diagnosis';
import type { ReadingContract } from '../readingContract';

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

async function compose(prose?: unknown) {
  const fetchMock = vi.fn(() =>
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
  );
  vi.stubGlobal('fetch', fetchMock);
  const result = await composeWatchOracleResponse({
    verdict: verdictFor(),
    question: QUESTION,
    readingId: 'r-wire',
    enforceWordRange: false,
    computedAt: new Date('2026-12-03T11:22:00Z'),
  });
  return { ...result, fetchMock };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('verdictWordInOpening', () => {
  it('finds each verdict word in the first two sentences', () => {
    expect(verdictWordInOpening('YES', 'Yes, the way is open.')).toBe(true);
    expect(verdictWordInOpening('DELAYED_YES', 'This is a delayed yes: it comes later.')).toBe(
      true,
    );
    expect(verdictWordInOpening('MIXED', 'The signs are clear. Mixed, in truth.')).toBe(true);
    expect(verdictWordInOpening('NO', 'No, not in its present form.')).toBe(true);
  });

  it('does not accept a plain yes for a delayed yes', () => {
    expect(verdictWordInOpening('DELAYED_YES', 'Yes, this will come.')).toBe(false);
  });

  it('ignores a verdict word that only appears after the opening', () => {
    expect(verdictWordInOpening('NO', 'One. Two. No, finally.')).toBe(false);
  });
});

describe('fallback narration states the verdict word', () => {
  it('opens with the verdict for every outcome', async () => {
    const { contract } = await compose();
    const outcomes: RkpOutcome[] = [
      'FAVOURABLE',
      'UNFAVOURABLE',
      'DELAYED',
      'UNCERTAIN',
      'CONDITIONAL',
      'PREMATURE',
      'ESCALATING',
      'DECLINING',
    ];
    for (const outcome of outcomes) {
      const c = {
        ...contract,
        diagnosis: { ...contract.diagnosis, outcome, obstructingAgent: null },
      } as unknown as ReadingContract;
      const n = buildDeterministicFallbackNarration(c);
      const { verdict } = toVerdictLabel(outcome, 'HIGH');
      expect(verdictWordInOpening(verdict, n.rkp_finding), outcome).toBe(true);
    }
  });
});

describe('composition wiring', () => {
  it('carries a verdictLabel consistent with the outcome, identical across model behaviours', async () => {
    const a = await compose();
    const b = await compose({
      rkp_finding: 'Steady.',
      interpretation: 'Steady.',
      recommended_approach: 'Steady.',
      why_this_remedy: null,
      signature: 'Steady.',
    });
    const expected = toVerdictLabel(
      a.composition.diagnosis.outcome as RkpOutcome,
      verdictFor().confidence,
    );
    expect(a.composition.verdictLabel).toEqual(expected);
    expect(b.composition.verdictLabel).toEqual(expected);
  });

  it('tells the model the settled verdict in its brief', async () => {
    const { fetchMock, composition } = await compose();
    const init = (fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1];
    const body = JSON.parse(init.body) as { messages: Array<{ content: string }> };
    const brief = body.messages[0]?.content ?? '';
    expect(brief).toContain('VERDICT (settled');
    expect(brief).toContain(composition.verdictLabel!.label);
  });

  it('still serves valid model prose that omits the verdict word', async () => {
    const prose = {
      rkp_finding: 'The matter stands as the chart shows it.',
      interpretation: 'Take it one steady step at a time.',
      recommended_approach: 'Keep your other options open while you wait.',
      why_this_remedy: null,
      signature: 'Steady steps.',
    };
    const { composition } = await compose(prose);
    expect(composition.narration).not.toBeNull();
  });
});
