/**
 * composeWatchOracleResponse through configured routes. Whatever provider
 * writes (or fails to write) the prose, the engine-owned judgment is
 * identical, the reply still passes the same deterministic validation, and a
 * shadow's reply never appears in the composition.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../config', () => ({
  ANTHROPIC_API_KEY: { value: () => 'test-key' },
  FUNCTION_OPTS: {},
  ORACLE_FUNCTION_OPTS: {},
}));

import { buildWatchChart } from '../../engine/rkp/watchChart';
import { judgeWatchChart, type DisplayWatchVerdict } from '../../engine/rkp/watchJudgment';
import { classifyQuestion } from '../../engine/rkp/question/questionKeywords';
import { toBoundaryPlanetName } from '../../utils/planetBoundaryName';
import { composeWatchOracleResponse } from '../../oracle/responseComposer';
import { buildDeterministicFallbackNarration } from '../../oracle/narrationFallback';
import { AI_CONFIG_ENV } from '../routing';

const QUESTION = 'Will I get married this year?';
const MOMENT = '2026-10-14T23:02:00+05:30';

function verdict(): DisplayWatchVerdict {
  const raw = judgeWatchChart(buildWatchChart(MOMENT), classifyQuestion(QUESTION));
  return {
    ...raw,
    obstruction: toBoundaryPlanetName(raw.obstruction),
    targetRuler: toBoundaryPlanetName(raw.targetRuler),
    lagnaRuler: toBoundaryPlanetName(raw.lagnaRuler),
  };
}

const PRIMARY_PROSE = {
  rkp_finding: 'Not this way, not yet. The matter is held back for now.',
  interpretation: 'This is a delay to wait through, not a door to force.',
  recommended_approach: 'Step back and let the matter settle before you press it.',
  why_this_remedy: 'What is counselled steadies you while the matter is held.',
  signature: 'Patience.',
};
const SHADOW_PROSE = { ...PRIMARY_PROSE, signature: 'SHADOW-ONLY-MARKER' };

const anthropicReply = (body: unknown) =>
  new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(body) }] }), {
    status: 200,
  });
const openAiReply = (body: unknown) =>
  new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(body) } }] }), {
    status: 200,
  });

function useConfig(cfg: unknown): void {
  if (cfg === null) {
    delete process.env[AI_CONFIG_ENV];
  } else {
    process.env[AI_CONFIG_ENV] = JSON.stringify(cfg);
  }
}

async function compose() {
  return composeWatchOracleResponse({
    verdict: verdict(),
    question: QUESTION,
    readingId: 'r-routing',
    computedAt: new Date('2026-10-14T17:32:00Z'),
  });
}

const engineOwned = (r: Awaited<ReturnType<typeof compose>>) => ({
  diagnosis: r.composition.diagnosis,
  protocol: r.composition.protocol,
  suggestedQuestions: r.composition.suggestedQuestions,
  fingerprint: r.composition.contractFingerprint,
  contract: { diagnosis: r.contract.diagnosis, remedy: r.contract.remedy },
});

const OPENAI = { 'openai:gpt-test': { provider: 'openai', model: 'gpt-test' } };

afterEach(() => {
  vi.unstubAllGlobals();
  useConfig(null);
  delete process.env.OPENAI_API_KEY;
});

describe('narration through a configured route', () => {
  it('another provider as primary: same judgment, its prose validated and served', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(anthropicReply(PRIMARY_PROSE))),
    );
    const baseline = await compose();

    useConfig({ models: OPENAI, tasks: { reading_narration: { primary: 'openai:gpt-test' } } });
    process.env.OPENAI_API_KEY = 'o';
    const fetchMock = vi.fn((_url: string) => Promise.resolve(openAiReply(PRIMARY_PROSE)));
    vi.stubGlobal('fetch', fetchMock);
    const routed = await compose();

    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.openai.com/v1/chat/completions');
    expect(engineOwned(routed)).toEqual(engineOwned(baseline));
    expect(routed.composition.narration).toEqual(baseline.composition.narration);
  });

  it('baseline route, provider down: no prose, judgment intact (unchanged behaviour)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('down', { status: 500 }))),
    );
    const r = await compose();
    expect(r.composition.narration).toBeNull();
    expect(r.composition.speakableText).toBeNull();
    expect(r.composition.protocol).toBeDefined();
  });

  it('onFailure "deterministic", provider down: the contract-built narration is served', async () => {
    useConfig({
      tasks: {
        reading_narration: { primary: 'anthropic:claude-opus-5', onFailure: 'deterministic' },
      },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('network down'))),
    );
    const r = await compose();
    expect(r.composition.narration).toEqual(buildDeterministicFallbackNarration(r.contract));
    expect(r.composition.speakableText).not.toBeNull();
  });

  it('fallback provider serves when the primary fails', async () => {
    useConfig({
      models: OPENAI,
      tasks: {
        reading_narration: { primary: 'anthropic:claude-opus-5', fallbacks: ['openai:gpt-test'] },
      },
    });
    process.env.OPENAI_API_KEY = 'o';
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.includes('anthropic')
            ? new Response('down', { status: 529 })
            : openAiReply(PRIMARY_PROSE),
        ),
      ),
    );
    const r = await compose();
    expect(r.composition.narration?.rkp_finding).toBe(PRIMARY_PROSE.rkp_finding);
  });

  it("a shadow's prose never reaches the composition", async () => {
    useConfig({
      models: OPENAI,
      tasks: {
        reading_narration: {
          primary: 'anthropic:claude-opus-5',
          shadows: [{ model: 'openai:gpt-test', sampleRate: 1 }],
        },
      },
    });
    process.env.OPENAI_API_KEY = 'o';
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(
        url.includes('anthropic') ? anthropicReply(PRIMARY_PROSE) : openAiReply(SHADOW_PROSE),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const r = await compose();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(r.composition)).not.toContain('SHADOW-ONLY-MARKER');
    expect(r.composition.narration?.signature).toBe('Patience.');
  });

  it('a shadow cannot rescue a failed primary', async () => {
    useConfig({
      models: OPENAI,
      tasks: {
        reading_narration: {
          primary: 'anthropic:claude-opus-5',
          shadows: [{ model: 'openai:gpt-test', sampleRate: 1 }],
        },
      },
    });
    process.env.OPENAI_API_KEY = 'o';
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.includes('anthropic')
            ? new Response('down', { status: 500 })
            : openAiReply(SHADOW_PROSE),
        ),
      ),
    );
    const r = await compose();
    expect(r.composition.narration).toBeNull();
    expect(JSON.stringify(r.composition)).not.toContain('SHADOW-ONLY-MARKER');
  });

  it("another provider's prose still faces the deterministic validator", async () => {
    useConfig({ models: OPENAI, tasks: { reading_narration: { primary: 'openai:gpt-test' } } });
    process.env.OPENAI_API_KEY = 'o';
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          openAiReply({
            ...PRIMARY_PROSE,
            rkp_finding: 'The answer is yes. It is fulfilled and will certainly happen.',
          }),
        ),
      ),
    );
    const r = await compose();
    expect(r.composition.narration).toEqual(buildDeterministicFallbackNarration(r.contract));
  });
});
