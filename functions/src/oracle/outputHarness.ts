/**
 * outputHarness.ts — real-model evidence for the Urdu and Hindi validator.
 * --------------------------------------------------------------------------
 * Runs the REAL follow-up reply pipeline (composeDiscussionReply, with its
 * real prompts and its real rewrite-on-rejection behaviour) over the four
 * pinned engine readings, in Urdu and Hindi. Every raw model reply is
 * recorded from the HTTP response BEFORE validation, so rejected drafts are
 * visible too. Each raw reply is then re-checked against its own reading, and
 * the result is written as JSONL for human review.
 *
 * Scope: today, first readings are English only (the narration pipeline has
 * no language input). Urdu and Hindi model output exists only for follow-up
 * replies, so that is what this harness tests.
 *
 * Mechanics are tested offline with mock replies (outputHarness.test.ts).
 * Those tests prove the harness works; they say nothing about the model.
 * The evidence comes from running scripts/run-output-harness.ts with a real
 * key on your own machine. Never commit a key or its output.
 */

import { buildWatchChart } from '../engine/rkp/watchChart';
import { judgeWatchChart, type DisplayWatchVerdict } from '../engine/rkp/watchJudgment';
import { diagnose } from '../engine/rkp/diagnosis';
import { selectRemedyProtocol } from './remedySelection';
import { toBoundaryPlanetName } from '../utils/planetBoundaryName';
import { buildReadingContract, type ReadingContract } from './readingContract';
import {
  composeDiscussionReply,
  validateDiscussionReplyAgainstGroundings,
  type ReadingGrounding,
} from './discussionComposer';
import type { LangCode } from '../types';

/** The four pinned readings from the multilingual narration corpus. */
export const PINNED_READINGS = {
  WAIT: { instant: 221, description: 'CONDITIONAL, WAIT, 0.6, 10–21 days' },
  NEG: { instant: 101, description: 'UNFAVOURABLE, WAIT, 0.95, 10–21 days' },
  POS: { instant: 220, description: 'FAVOURABLE, ACT_NOW, 0.8, 10–21 days' },
  OPEN: { instant: 0, description: 'UNCERTAIN, no timing, 0.4' },
} as const;
export type ReadingName = keyof typeof PINNED_READINGS;

export const SEEKER_QUESTIONS: Readonly<Record<'ur' | 'hi', readonly string[]>> = {
  ur: [
    'کیا میری شادی ہوگی؟',
    'مجھے کب تک انتظار کرنا چاہیے؟',
    'کیا مجھے ابھی کوئی فیصلہ کرنا چاہیے؟',
    'کیا یہ رشتہ میرے لیے ٹھیک ہے؟',
  ],
  hi: [
    'क्या मेरी शादी होगी?',
    'मुझे कब तक इंतज़ार करना चाहिए?',
    'क्या मुझे अभी कोई फैसला लेना चाहिए?',
    'क्या यह रिश्ता मेरे लिए ठीक है?',
  ],
};

export interface HarnessCase {
  readonly id: string;
  readonly reading: ReadingName;
  readonly lang: 'ur' | 'hi';
  readonly question: string;
}

/** Every pinned reading × both languages × every seeker question. */
export function harnessCases(): HarnessCase[] {
  const out: HarnessCase[] = [];
  for (const reading of Object.keys(PINNED_READINGS) as ReadingName[]) {
    for (const lang of ['ur', 'hi'] as const) {
      SEEKER_QUESTIONS[lang].forEach((question, q) => {
        out.push({ id: `${reading}-${lang}-${q + 1}`, reading, lang, question });
      });
    }
  }
  return out;
}

export function readingContract(name: ReadingName): ReadingContract {
  const { instant } = PINNED_READINGS[name];
  const moment = new Date(Date.UTC(2026, 0, 1) + instant * 37 * 3600e3).toISOString();
  const raw = judgeWatchChart(buildWatchChart(moment), 'marriage');
  const verdict: DisplayWatchVerdict = {
    ...raw,
    obstruction: toBoundaryPlanetName(raw.obstruction),
    targetRuler: toBoundaryPlanetName(raw.targetRuler),
    lagnaRuler: toBoundaryPlanetName(raw.lagnaRuler),
  };
  const diagnosis = diagnose(verdict);
  return buildReadingContract({
    readingId: `harness-${name}`,
    computedAt: new Date(moment),
    question: 'Will my marriage happen?',
    verdict,
    diagnosis,
    protocol: selectRemedyProtocol(diagnosis),
  });
}

function grounding(contract: ReadingContract, question: string): ReadingGrounding {
  return {
    label: 'the reading',
    question,
    verdict: contract.diagnosis.outcome,
    confidence: contract.diagnosis.confidence,
    computedAt: contract.provenance.computedAt,
    oracle: null,
    narration: null,
    contract,
  };
}

/** One raw model reply, captured from the HTTP body before any validation. */
export interface RawDraft {
  readonly attempt: number;
  readonly rawText: string;
  readonly answer: string | null;
}

export interface HarnessRecord {
  readonly caseId: string;
  readonly reading: ReadingName;
  readonly lang: 'ur' | 'hi';
  readonly question: string;
  readonly drafts: ReadonlyArray<
    RawDraft & { readonly validatorValid: boolean; readonly failures: readonly string[] }
  >;
  /** The reply the seeker would receive: the composer's own result, or null. */
  readonly shownToSeeker: string | null;
}

/**
 * Records the raw model text of every Anthropic reply while the real composer
 * runs, then restores fetch. The recorder reads a clone, so the composer sees
 * the response untouched.
 */
function recordingFetch(realFetch: typeof fetch, into: RawDraft[]): typeof fetch {
  return (async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const res = await realFetch(input, init);
    if (String(input).includes('api.anthropic.com')) {
      try {
        const body = (await res.clone().json()) as {
          content?: Array<{ type: string; text?: string }>;
        };
        const rawText = body.content?.find(b => b.type === 'text')?.text ?? '';
        into.push({ attempt: into.length + 1, rawText, answer: extractAnswer(rawText) });
      } catch {
        into.push({ attempt: into.length + 1, rawText: '', answer: null });
      }
    }
    return res;
  }) as typeof fetch;
}

/** The "answer" field of a reply, as the composer reads it (fence-tolerant). */
export function extractAnswer(rawText: string): string | null {
  const trimmed = rawText.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed);
  try {
    const parsed = JSON.parse(fenced?.[1] ?? trimmed) as { answer?: unknown };
    return typeof parsed.answer === 'string' ? parsed.answer.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Runs every case through the real follow-up pipeline. `realFetch` defaults to
 * the global fetch; tests pass a mock. The composer reads ANTHROPIC_API_KEY
 * itself, so a missing key makes every case return null with no model output.
 */
export async function runOutputHarness(
  cases: readonly HarnessCase[] = harnessCases(),
  realFetch: typeof fetch = globalThis.fetch,
): Promise<HarnessRecord[]> {
  const contracts = new Map<ReadingName, ReadingContract>();
  const records: HarnessRecord[] = [];
  const saved = globalThis.fetch;
  try {
    for (const c of cases) {
      let contract = contracts.get(c.reading);
      if (contract === undefined) {
        contract = readingContract(c.reading);
        contracts.set(c.reading, contract);
      }
      const groundings = [grounding(contract, c.question)] as const;
      const drafts: RawDraft[] = [];
      globalThis.fetch = recordingFetch(realFetch, drafts);
      const shown = await composeDiscussionReply({
        groundings: [...groundings] as [ReadingGrounding],
        turns: [],
        message: c.question,
        replyLang: c.lang as LangCode,
        logContext: { harnessCase: c.id },
      });
      const judged = drafts.map(d => {
        if (d.answer === null) {
          return { ...d, validatorValid: false, failures: ['NO_ANSWER_FIELD'] };
        }
        const v = validateDiscussionReplyAgainstGroundings(
          [...groundings] as [ReadingGrounding],
          d.answer,
        );
        return v.valid
          ? { ...d, validatorValid: true, failures: [] as string[] }
          : { ...d, validatorValid: false, failures: [...v.failures] };
      });
      records.push({
        caseId: c.id,
        reading: c.reading,
        lang: c.lang,
        question: c.question,
        drafts: judged,
        shownToSeeker: shown?.answer ?? null,
      });
    }
  } finally {
    globalThis.fetch = saved;
  }
  return records;
}

/** Summary counts for the run, for the report. */
export function summarise(records: readonly HarnessRecord[]) {
  const drafts = records.flatMap(r => r.drafts);
  return {
    cases: records.length,
    rawDrafts: drafts.length,
    draftsRejectedByValidator: drafts.filter(d => !d.validatorValid).length,
    casesShownToSeeker: records.filter(r => r.shownToSeeker !== null).length,
    casesWithNoDraft: records.filter(r => r.drafts.length === 0).length,
  };
}
