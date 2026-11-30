/**
 * Usage accounting for follow-up replies: the seeker is charged exactly what
 * the pre-orchestration code charged — input + output + cache-write +
 * cache-read tokens of each served draft (utils/monetization.ts reads
 * `tokensUsed`) — and never for a failed fallback attempt or a shadow.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../config', () => ({
  ANTHROPIC_API_KEY: { value: () => 'test-key' },
  FUNCTION_OPTS: {},
  ORACLE_FUNCTION_OPTS: {},
}));

import { buildWatchChart } from '../../engine/rkp/watchChart';
import { judgeWatchChart, type DisplayWatchVerdict } from '../../engine/rkp/watchJudgment';
import { diagnose } from '../../engine/rkp/diagnosis';
import { selectRemedyProtocol } from '../../oracle/remedySelection';
import { toBoundaryPlanetName } from '../../utils/planetBoundaryName';
import { buildReadingContract } from '../../oracle/readingContract';
import {
  composeDiscussionReply,
  tokensFromUsage,
  type ReadingGrounding,
} from '../../oracle/discussionComposer';
import { AI_CONFIG_ENV } from '../routing';

const QUESTION = 'When will this app will be launched successfully';

function groundings(): [ReadingGrounding, ...ReadingGrounding[]] {
  const raw = judgeWatchChart(buildWatchChart('2026-10-10T16:28:00+05:30'), 'general');
  const verdict: DisplayWatchVerdict = {
    ...raw,
    obstruction: toBoundaryPlanetName(raw.obstruction),
    targetRuler: toBoundaryPlanetName(raw.targetRuler),
    lagnaRuler: toBoundaryPlanetName(raw.lagnaRuler),
  };
  const diagnosis = diagnose(verdict);
  return [
    {
      label: 'the launch reading',
      question: QUESTION,
      verdict: 'DELAYED',
      confidence: 0.6,
      computedAt: '2026-10-10T10:58:00.000Z',
      oracle: null,
      narration: null,
      contract: buildReadingContract({
        readingId: 'r-launch',
        computedAt: new Date('2026-10-10T10:58:00.000Z'),
        question: QUESTION,
        verdict,
        diagnosis,
        protocol: selectRemedyProtocol(diagnosis),
      }),
    },
  ];
}

const REFUSED = 'Watch the unfinished work Zuhal is holding. For now, the answer is no.';
const ACCEPTED = 'Watch the unfinished work Zuhal is holding; it is held for now, not closed.';

const USAGE_1 = {
  input_tokens: 1200,
  output_tokens: 300,
  cache_creation_input_tokens: 40,
  cache_read_input_tokens: 900,
};
const USAGE_2 = { input_tokens: 1250, output_tokens: 280, cache_read_input_tokens: 1100 };

const anthropic = (answer: string, usage: Record<string, number>) =>
  new Response(
    JSON.stringify({
      content: [
        {
          type: 'text',
          text: JSON.stringify({ answer, is_new_question: false, conversation_complete: false }),
        },
      ],
      usage,
    }),
    { status: 200 },
  );

const openAi = (answer: string) =>
  new Response(
    JSON.stringify({
      choices: [
        {
          message: {
            content: JSON.stringify({
              answer,
              is_new_question: false,
              conversation_complete: false,
            }),
          },
        },
      ],
      usage: { prompt_tokens: 999, completion_tokens: 99 },
    }),
    { status: 200 },
  );

const ask = () =>
  composeDiscussionReply({
    groundings: groundings(),
    turns: [],
    message: 'What should I watch for next?',
    replyLang: 'en',
  });

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env[AI_CONFIG_ENV];
  delete process.env.OPENAI_API_KEY;
});

describe('discussion tokensUsed', () => {
  it('baseline: one draft is charged exactly the legacy tokensFromUsage total', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(anthropic(ACCEPTED, USAGE_1))),
    );
    const reply = await ask();
    expect(reply?.tokensUsed).toBe(tokensFromUsage(USAGE_1));
    expect(reply?.tokensUsed).toBe(2440);
  });

  it('baseline: a rewrite is charged both drafts, as before', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(anthropic(REFUSED, USAGE_1))
      .mockResolvedValueOnce(anthropic(ACCEPTED, USAGE_2));
    vi.stubGlobal('fetch', fetchMock);
    const reply = await ask();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(reply?.answer).toBe(ACCEPTED);
    expect(reply?.tokensUsed).toBe(tokensFromUsage(USAGE_1) + tokensFromUsage(USAGE_2));
  });

  it('a shadow model is never charged to the seeker', async () => {
    process.env[AI_CONFIG_ENV] = JSON.stringify({
      models: { 'openai:gpt-test': { provider: 'openai', model: 'gpt-test' } },
      tasks: {
        discussion_reply: {
          primary: 'anthropic:claude-opus-5',
          shadows: [{ model: 'openai:gpt-test', sampleRate: 1 }],
        },
      },
    });
    process.env.OPENAI_API_KEY = 'o';
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(
        url.includes('anthropic') ? anthropic(ACCEPTED, USAGE_1) : openAi('shadow reply'),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const reply = await ask();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(reply?.answer).toBe(ACCEPTED);
    expect(reply?.tokensUsed).toBe(tokensFromUsage(USAGE_1));
  });

  it('a failed primary is not charged; the serving fallback is', async () => {
    process.env[AI_CONFIG_ENV] = JSON.stringify({
      models: { 'openai:gpt-test': { provider: 'openai', model: 'gpt-test' } },
      tasks: {
        discussion_reply: { primary: 'anthropic:claude-opus-5', fallbacks: ['openai:gpt-test'] },
      },
    });
    process.env.OPENAI_API_KEY = 'o';
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.includes('anthropic')
            ? new Response('overloaded', { status: 529 })
            : openAi(ACCEPTED),
        ),
      ),
    );
    const reply = await ask();
    expect(reply?.answer).toBe(ACCEPTED);
    expect(reply?.tokensUsed).toBe(999 + 99);
  });
});
