/**
 * Watch-RKP regression freeze — guards the Astronomical RKP removal.
 * --------------------------------------------------------------------------
 * Captured on the PRE-REMOVAL engine (main @ 062d063) and committed as
 * fixtures/watch-rkp-regression.json. Every later run recomputes the same
 * deterministic pipeline askWatchOracle runs and must reproduce it exactly:
 *
 *   classifyQuestion → buildWatchChart → judgeWatchChart →
 *   toBoundaryPlanetName → diagnose → selectRemedyProtocol
 *
 * plus the raw ephemeris fields the watch chart is built from, and the
 * display-only Day Lord / Hora Lord the Sky Clock shows.
 *
 * What this proves: removing KP sub-lords, cusps, nakshatra lords and the
 * Ruling-Planet witness changed NO verdict, NO chart placement and NO
 * displayed time lord. It deliberately does NOT encode the owner's
 * Rulebook v0.1 — it freezes current behaviour, nothing more.
 *
 * Regenerate ONLY when a judgment change is owner-approved:
 *   FREEZE_WATCH_RKP=1 npx vitest run watchRkpRegression
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { buildChart } from '../engine/primitives/chartBuilder';
import {
  dayLordAtMoment,
  horaLordAtMoment,
  msUntilNextHora,
} from '../engine/primitives/rulingPlanets';
import { buildWatchChart } from '../engine/rkp/watchChart';
import { judgeWatchChart, type DisplayWatchVerdict } from '../engine/rkp/watchJudgment';
import { diagnose } from '../engine/rkp/diagnosis';
import { classifyQuestion } from '../engine/kp/rules/questionKeywords';
import { selectRemedyProtocol } from '../oracle/remedySelection';
import { toBoundaryPlanetName } from '../utils/planetBoundaryName';
import { localIsoFromOffset } from '../utils/localTime';
import { PLANETS } from '../engine/types/chart';

const FIXTURE = resolve(__dirname, 'fixtures/watch-rkp-regression.json');

/** One representative question per category, plus multi-keyword and empty-match cases. */
const QUESTIONS: readonly string[] = [
  'Will I get the job I interviewed for?',
  'Will I marry the person I love?',
  'Will I recover the money I lent?',
  'Will my health improve after the surgery?',
  'Will I be able to buy this house?',
  'Will my visa be approved for the trip?',
  'Will I win the court case?',
  'Will I pass my upcoming exam?',
  'Will my new business succeed?',
  'Will we be blessed with a child?',
  'Will I find my lost phone?',
  'Will my enemies stop harming me?',
  'Will my prayers be answered?',
  'Will things get better for me?',
  'Will my job help me buy a house?',
  'میری شادی کب ہوگی؟',
];

/** Offsets that move the same instant into different watch brackets. */
const OFFSETS: readonly number[] = [330, 300, 0, -300, 345];

/** 48 instants, one per month 2025–2028, minute stepped so all 12 brackets appear. */
function instants(): string[] {
  const out: string[] = [];
  for (let i = 0; i < 48; i++) {
    const year = 2025 + Math.floor(i / 12);
    const month = (i % 12) + 1;
    const day = 1 + ((i * 5) % 27);
    const hour = (i * 7) % 24;
    const minute = (i * 13) % 60;
    out.push(new Date(Date.UTC(year, month - 1, day, hour, minute, 30)).toISOString());
  }
  return out;
}

function capture(): unknown {
  const cases: unknown[] = [];
  const ephemeris: unknown[] = [];
  const timeLords: unknown[] = [];

  instants().forEach((utc, i) => {
    // Raw ephemeris fields the watch chart consumes (KP fields excluded on purpose).
    const raw = buildChart(utc, 34.08, 74.8);
    ephemeris.push({
      utc,
      ayanamsaValue: raw.ayanamsaValue,
      julianDayUt: raw.julianDayUt,
      planets: PLANETS.map(p => {
        const pp = raw.planets[p];
        return {
          planet: p,
          siderealLongitude: pp.siderealLongitude,
          siderealLatitude: pp.siderealLatitude,
          dailySpeed: pp.dailySpeed,
          isRetrograde: pp.isRetrograde,
          isCombust: pp.isCombust,
          sign: pp.sign,
          degreeInSign: pp.degreeInSign,
        };
      }),
    });

    // Display-only time lords (Sky Clock / Home), three longitudes.
    const ms = new Date(utc).getTime();
    for (const lon of [74.8, 67.0, 0]) {
      timeLords.push({
        utc,
        lon,
        dayLord: dayLordAtMoment(ms, lon),
        horaLord: horaLordAtMoment(ms, lon),
        msUntilNextHora: msUntilNextHora(ms, lon),
      });
    }

    const offset = OFFSETS[i % OFFSETS.length] as number;
    const localMoment = localIsoFromOffset(new Date(utc), offset);
    const chart = buildWatchChart(localMoment);

    for (const question of QUESTIONS) {
      const qType = classifyQuestion(question);
      const verdict = judgeWatchChart(chart, qType);
      const publicVerdict: DisplayWatchVerdict = {
        ...verdict,
        obstruction: toBoundaryPlanetName(verdict.obstruction),
        targetRuler: toBoundaryPlanetName(verdict.targetRuler),
        lagnaRuler: toBoundaryPlanetName(verdict.lagnaRuler),
      };
      const diagnosis = diagnose(publicVerdict);
      const protocol = selectRemedyProtocol(diagnosis);
      cases.push({
        utc,
        offset,
        localMoment,
        question,
        qType,
        chart: {
          window: chart.window,
          lagnaSign: chart.lagnaSign,
          lagnaRuler: chart.lagnaRuler,
          planets: PLANETS.map(p => chart.planets[p]),
          houses: chart.houses.map(h => ({
            house: h.house,
            sign: h.sign,
            ruler: h.ruler,
            occupants: h.occupants,
            aspectedBy: h.aspectedBy,
          })),
        },
        verdict: publicVerdict,
        diagnosis,
        protocolStepIds: protocol.steps.map(s => s.remedy.id),
        interventionRequired: protocol.interventionRequired,
      });
    }
  });

  return { capturedFrom: 'main@062d063 (pre-removal)', ephemeris, timeLords, cases };
}

describe('Watch-RKP regression freeze', () => {
  it('reproduces the pre-removal engine output exactly', () => {
    // JSON round-trip so `undefined`/frozen-array differences cannot mask a change.
    const current = JSON.parse(JSON.stringify(capture())) as unknown;

    if (process.env.FREEZE_WATCH_RKP === '1' || !existsSync(FIXTURE)) {
      if (process.env.FREEZE_WATCH_RKP !== '1') {
        throw new Error(`Missing ${FIXTURE}. Generate it with FREEZE_WATCH_RKP=1.`);
      }
      mkdirSync(dirname(FIXTURE), { recursive: true });
      writeFileSync(FIXTURE, `${JSON.stringify(current)}\n`);
    }

    const frozen = JSON.parse(readFileSync(FIXTURE, 'utf8')) as unknown;
    expect(current).toEqual(frozen);
  });
});
