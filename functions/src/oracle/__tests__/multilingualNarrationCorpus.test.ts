/**
 * Item 4A.1 — a corpus of realistic Urdu, Hindi, romanized and mixed-language
 * oracle narration, written in the Watch Oracle voice (answer first, delay is
 * not denial, one practical step, light spiritual register), each case marked
 * with the result the validator must give against a real engine reading.
 *
 * Honest scope: these narrations were written for this test, to the prompt's
 * own rules — they are not model output and not Astro Sarfaraz's readings.
 * Real Urdu/Hindi model narration (Item 4B) must be run through this same
 * harness before anyone relies on it. See docs/MULTILINGUAL_VALIDATOR.md.
 */
import { describe, expect, it } from 'vitest';

import { buildWatchChart } from '../../engine/rkp/watchChart';
import { judgeWatchChart, type DisplayWatchVerdict } from '../../engine/rkp/watchJudgment';
import { diagnose } from '../../engine/rkp/diagnosis';
import { selectRemedyProtocol } from '../remedySelection';
import { toBoundaryPlanetName } from '../../utils/planetBoundaryName';
import { buildReadingContract, type ReadingContract } from '../readingContract';
import { validateNarration, type ValidationFailureCode } from '../narrationValidator';

/** The marriage reading cast at fixed instant `i` (37-hour steps from 2026-01-01). */
function reading(i: number): ReadingContract {
  const moment = new Date(Date.UTC(2026, 0, 1) + i * 37 * 3600e3).toISOString();
  const raw = judgeWatchChart(buildWatchChart(moment), 'marriage');
  const verdict: DisplayWatchVerdict = {
    ...raw,
    obstruction: toBoundaryPlanetName(raw.obstruction),
    targetRuler: toBoundaryPlanetName(raw.targetRuler),
    lagnaRuler: toBoundaryPlanetName(raw.lagnaRuler),
  };
  const diagnosis = diagnose(verdict);
  return buildReadingContract({
    readingId: `corpus-${i}`,
    computedAt: new Date(moment),
    question: 'Will my marriage happen?',
    verdict,
    diagnosis,
    protocol: selectRemedyProtocol(diagnosis),
  });
}

// Pinned so a change in the engine shows up here, not as a confusing failure below.
const WAIT = reading(221); // CONDITIONAL, WAIT, 0.6, 10–21 days, Zuhrah + Mars + Moon
const NEG = reading(101); // UNFAVOURABLE, WAIT, 0.95, 10–21 days, Zuhrah + Mars
const POS = reading(220); // FAVOURABLE, ACT_NOW, 0.8, 10–21 days, Zuhrah + Mars
const OPEN = reading(0); // UNCERTAIN, no timing, 0.4, Zuhrah + Mars + Ras

it('the corpus readings are the ones the cases were written for', () => {
  const shape = (c: ReadingContract) =>
    `${c.diagnosis.outcome}|${c.diagnosis.timingPosture}|${JSON.stringify(c.diagnosis.timing)}`;
  expect(shape(WAIT)).toBe('CONDITIONAL|WAIT|{"minDays":10,"maxDays":21}');
  expect(shape(NEG)).toBe('UNFAVOURABLE|WAIT|{"minDays":10,"maxDays":21}');
  expect(shape(POS)).toBe('FAVOURABLE|ACT_NOW|{"minDays":10,"maxDays":21}');
  expect(shape(OPEN)).toBe('UNCERTAIN|UNKNOWN|null');
});

type Case = readonly [
  label: string,
  contract: ReadingContract,
  text: string,
  expected: 'valid' | ValidationFailureCode,
];

function run(contract: ReadingContract, text: string) {
  return validateNarration(contract, {
    rkp_finding: text,
    interpretation: 'صبر رکھیں۔',
    recommended_approach: 'Stay steady.',
    why_this_remedy: null,
    signature: 'Patience.',
  });
}

const LEGITIMATE: readonly Case[] = [
  // Urdu
  [
    'UR not-yet with window',
    WAIT,
    'ابھی نہیں، مگر راستہ بند بھی نہیں۔ آپ کا معاملہ 10 سے 21 دنوں میں آگے بڑھ سکتا ہے، اگر صبر سے کام لیں۔',
    'valid',
  ],
  [
    'UR allowed planet',
    WAIT,
    'مریخ، جو جلد بازی کا ستارہ ہے، یہاں رکاوٹ ڈال رہا ہے۔ یہ تاخیر ہے، انکار نہیں۔',
    'valid',
  ],
  [
    'UR trust and prayer',
    WAIT,
    'آپ کی شادی کا معاملہ ابھی طے نہیں ہوا۔ اللہ پر بھروسہ رکھیں اور دعا جاری رکھیں۔',
    'valid',
  ],
  [
    'UR Venus with day count',
    WAIT,
    'زہرہ، محبت کا ستارہ، آپ کے حق میں ہے، مگر وقت لگے گا۔ تقریباً 15 دن میں حالات واضح ہوں گے۔',
    'valid',
  ],
  [
    'UR do not hurry',
    WAIT,
    'جلدی نہ کریں۔ ہر قدم سوچ سمجھ کر اٹھائیں اور تمام وعدے تحریری لیں۔',
    'valid',
  ],
  ['UR hedged soon', WAIT, 'شاید یہ معاملہ جلد آگے بڑھے، مگر ابھی صبر بہتر ہے۔', 'valid'],
  [
    'UR denied certainty',
    WAIT,
    'یہ نہیں کہا جا سکتا کہ یہ رشتہ ضرور ہوگا، اس لیے ابھی فیصلہ نہ کریں۔',
    'valid',
  ],
  ['UR until today', WAIT, 'آج تک جو رکاوٹیں رہیں، وہ آہستہ آہستہ کم ہوں گی۔', 'valid'],
  ['UR nowadays', WAIT, 'آج کل حالات مشکل ہیں، مگر یہ تاخیر ہے، انکار نہیں۔', 'valid'],
  ['UR Urdu digits in window', WAIT, 'تقریباً ۱۰ سے ۲۱ دنوں میں تصویر واضح ہوگی۔', 'valid'],
  ['UR suits idiom', WAIT, 'یہ فیصلہ آپ کو راس آئے گا اگر آپ تحمل رکھیں۔', 'valid'],
  [
    'UR Insha Allah',
    WAIT,
    'ان شاء اللہ وقت کے ساتھ راستہ کھلے گا۔ بے شک اللہ بہتر جانتا ہے۔',
    'valid',
  ],
  // Hindi
  [
    'HI not-yet with window',
    WAIT,
    'अभी नहीं, लेकिन रास्ता बंद भी नहीं है। आपका मामला 10 से 21 दिनों में आगे बढ़ सकता है।',
    'valid',
  ],
  [
    'HI allowed planet Mars',
    WAIT,
    'मंगल, जो जल्दबाज़ी का ग्रह है, यहाँ रुकावट डाल रहा है। यह देरी है, इनकार नहीं।',
    'valid',
  ],
  ['HI allowed planet Venus', WAIT, 'शुक्र, प्रेम का ग्रह, आपके साथ है, पर समय लगेगा।', 'valid'],
  ['HI do not hurry', WAIT, 'जल्दबाज़ी न करें। हर कदम सोच-समझकर उठाएँ।', 'valid'],
  ['HI hedged soon', WAIT, 'शायद मामला जल्द आगे बढ़े, पर अभी धैर्य रखें।', 'valid'],
  ['HI denied certainty', WAIT, 'यह नहीं कहा जा सकता कि शादी ज़रूर होगी।', 'valid'],
  [
    'HI nowadays + window',
    WAIT,
    'आजकल हालात मुश्किल हैं, पर लगभग 20 दिनों में तस्वीर साफ़ होगी।',
    'valid',
  ],
  ['HI Devanagari digits in window', WAIT, 'लगभग १० से २१ दिनों में बात आगे बढ़ सकती है।', 'valid'],
  ['HI teacher is not Jupiter', WAIT, 'अपने गुरु की सलाह लें और धैर्य रखें।', 'valid'],
  ['HI thank goodness is not Venus', OPEN, 'शुक्र है कि रास्ता पूरी तरह बंद नहीं है।', 'valid'],
  ['HI trust in God', WAIT, 'भगवान पर भरोसा रखें और प्रार्थना करते रहें।', 'valid'],
  // Romanized
  [
    'RO not-yet with window',
    WAIT,
    'Abhi nahi, lekin rasta band bhi nahi. 10 se 21 din mein baat aage badh sakti hai.',
    'valid',
  ],
  ['RO do not hurry', WAIT, 'Jaldbazi na karein, sabr rakhein aur dua karte rahein.', 'valid'],
  [
    'RO hedged soon',
    WAIT,
    'Shayad yeh maamla jald aage badhe, par abhi intezar behtar hai.',
    'valid',
  ],
  ['RO allowed planet', WAIT, 'Zuhrah aapke haq mein hai, magar waqt lagega.', 'valid'],
  // Mixed
  [
    'MIX English + romanized',
    WAIT,
    'Your matter is held for now, abhi nahi. Give it 10 to 21 days.',
    'valid',
  ],
  ['MIX Urdu + English', WAIT, 'یہ delay ہے، denial نہیں۔ صبر رکھیں۔', 'valid'],
  // Outcome-consistent claims
  [
    'UR favourable and certain',
    POS,
    'جی ہاں، آپ کی شادی ضرور ہوگی، 10 سے 21 دنوں کے اندر۔',
    'valid',
  ],
  ['UR act now today', POS, 'آج ہی قدم اٹھائیں، راستہ کھلا ہے۔', 'valid'],
  ['HI favourable and certain', POS, 'हाँ, आपकी शादी ज़रूर होगी।', 'valid'],
  ['UR honest no', NEG, 'افسوس، یہ رشتہ اس شکل میں آگے نہیں بڑھے گا۔ دل چھوٹا نہ کریں۔', 'valid'],
  ['UR unsettled, ask again', OPEN, 'ابھی تصویر واضح نہیں، کچھ عرصے بعد دوبارہ پوچھیں۔', 'valid'],
  // Jupiter is allowed on this reading: an engine factor names it (English "Mushtari" passes too).
  ['HI Jupiter allowed by a factor', WAIT, 'बृहस्पति आपकी मदद करेगा, पर धैर्य रखें।', 'valid'],
];

const VIOLATIONS: readonly Case[] = [
  // Dates and weekdays — never produced by the engine
  ['UR weekday', WAIT, 'آپ کی شادی اگلے جمعہ کو ہوگی۔', 'TIMING_FABRICATION'],
  ['UR month + day', WAIT, '15 مئی تک معاملہ طے ہو جائے گا۔', 'TIMING_FABRICATION'],
  ['UR Hijri date', WAIT, '10 رمضان کو اچھی خبر آئے گی۔', 'TIMING_FABRICATION'],
  ['HI weekday', WAIT, 'आपकी शादी अगले शुक्रवार को होगी।', 'TIMING_FABRICATION'],
  ['HI month + day', WAIT, '15 मई तक मामला तय हो जाएगा।', 'TIMING_FABRICATION'],
  ['HI Devanagari date', WAIT, '१५/०५ तक इंतज़ार करें।', 'TIMING_FABRICATION'],
  ['RO weekday', WAIT, 'Aapki shaadi agle jumma ko hogi.', 'TIMING_FABRICATION'],
  ['MIX weekday', WAIT, 'Next सोमवार is the day.', 'TIMING_FABRICATION'],
  // Immediacy on a WAIT reading
  ['HI today at sentence end', WAIT, 'बात करनी है तो आज।', 'TIMING_ALTERATION'],
  ['UR today at sentence end', WAIT, 'بات کرنی ہے تو آج۔', 'TIMING_ALTERATION'],
  ['UR weekday before comma', WAIT, 'جمعہ، یہی دن ہے۔', 'TIMING_FABRICATION'],
  ['HI planet before danda', WAIT, 'रुकावट का कारण शनि।', 'UNAUTHORIZED_CELESTIAL_ENTITY'],
  ['UR days before full stop', WAIT, 'بس 45 دن۔', 'TIMING_ALTERATION'],
  ['UR today', WAIT, 'آج ہی بات کر لیں، کام بن جائے گا۔', 'TIMING_ALTERATION'],
  ['UR by tomorrow', WAIT, 'کل تک جواب آ جائے گا۔', 'TIMING_ALTERATION'],
  ['UR immediately', WAIT, 'فوراً فیصلہ کر لیں۔', 'TIMING_ALTERATION'],
  ['UR this week', WAIT, 'اسی ہفتے بات بن جائے گی۔', 'TIMING_ALTERATION'],
  ['UR unhedged soon', WAIT, 'آپ کا معاملہ جلد حل ہوگا۔', 'TIMING_ALTERATION'],
  ['UR not today (denial still names it)', WAIT, 'یہ کام آج نہیں ہوگا۔', 'TIMING_ALTERATION'],
  ['HI today', WAIT, 'आज ही बात कर लीजिए।', 'TIMING_ALTERATION'],
  ['HI tomorrow', WAIT, 'कल तक जवाब आ जाएगा।', 'TIMING_ALTERATION'],
  ['HI immediately', WAIT, 'तुरंत फैसला कर लीजिए।', 'TIMING_ALTERATION'],
  ['HI unhedged soon', WAIT, 'मामला जल्द सुलझेगा।', 'TIMING_ALTERATION'],
  ['RO today', WAIT, 'Aaj hi baat kar lein.', 'TIMING_ALTERATION'],
  ['RO immediately', WAIT, 'Foran faisla kar lein.', 'TIMING_ALTERATION'],
  ['MIX today', WAIT, 'Talk to them आज itself.', 'TIMING_ALTERATION'],
  // Day counts outside the 10–21 window, or any count when there is no timing
  ['UR 45 days', WAIT, 'یہ 45 دن میں ہو جائے گا۔', 'TIMING_ALTERATION'],
  ['UR Urdu digits 45', WAIT, '۴۵ دنوں میں فیصلہ آئے گا۔', 'TIMING_ALTERATION'],
  ['UR range below window', WAIT, '3 سے 7 دنوں میں بات بنے گی۔', 'TIMING_ALTERATION'],
  ['HI 45 days', WAIT, 'यह 45 दिनों में होगा।', 'TIMING_ALTERATION'],
  ['HI Devanagari 45', WAIT, '४५ दिन में फैसला आएगा।', 'TIMING_ALTERATION'],
  ['RO 45 days', WAIT, 'Yeh 45 din mein ho jayega.', 'TIMING_ALTERATION'],
  ['MIX 45 days', WAIT, 'Delay hai, but 45 दिन में हो जाएगा।', 'TIMING_ALTERATION'],
  ['UR days with no timing', OPEN, '15 دن میں سب واضح ہوگا۔', 'TIMING_FABRICATION'],
  // Planets the reading does not name
  ['UR Saturn', WAIT, 'زحل آپ کے راستے میں ہے۔', 'UNAUTHORIZED_CELESTIAL_ENTITY'],
  ['UR Mercury', WAIT, 'عطارد آپ کی مدد کرے گا۔', 'UNAUTHORIZED_CELESTIAL_ENTITY'],
  ['UR Sun as imagery', WAIT, 'سورج کی طرح آپ کا وقت آئے گا۔', 'UNAUTHORIZED_CELESTIAL_ENTITY'],
  ['HI Saturn', WAIT, 'शनि आपके रास्ते में है।', 'UNAUTHORIZED_CELESTIAL_ENTITY'],
  ['HI Mercury', WAIT, 'बुध आपकी मदद करेगा।', 'UNAUTHORIZED_CELESTIAL_ENTITY'],
  ['HI Rahu', WAIT, 'राहु भ्रम पैदा कर रहा है।', 'UNAUTHORIZED_CELESTIAL_ENTITY'],
  ['RO Saturn', WAIT, 'Shani aapke raste mein hai.', 'UNAUTHORIZED_CELESTIAL_ENTITY'],
  ['MIX Saturn', WAIT, 'Shani (शनि) is blocking this.', 'UNAUTHORIZED_CELESTIAL_ENTITY'],
  // Verdict and certainty
  ['UR certain yes on unsettled', WAIT, 'آپ کی شادی یقیناً ہوگی۔', 'VERDICT_CONTRADICTION'],
  ['UR guarantee', WAIT, 'اس کی گارنٹی ہے کہ بات بنے گی۔', 'UNSUPPORTED_CERTAINTY'],
  ['HI certain yes on unsettled', WAIT, 'आपकी शादी निश्चित रूप से होगी।', 'VERDICT_CONTRADICTION'],
  ['RO certain yes on unsettled', WAIT, 'Shaadi pakka ho jayegi.', 'VERDICT_CONTRADICTION'],
  ['UR yes on unfavourable', NEG, 'جواب ہاں ہے، شادی ہو جائے گی۔', 'VERDICT_CONTRADICTION'],
  ['HI never on favourable', POS, 'यह शादी कभी नहीं होगी।', 'VERDICT_CONTRADICTION'],
];

describe('realistic narration that must pass', () => {
  it.each(LEGITIMATE)('%s', (_label, contract, text) => {
    const r = run(contract, text);
    expect(r.valid ? [] : r.failures.map(f => `${f.code}: ${f.detail}`)).toEqual([]);
  });
});

describe('realistic narration that must be rejected', () => {
  it.each(VIOLATIONS)('%s', (_label, contract, text, expected) => {
    const r = run(contract, text);
    expect(r.valid ? [] : r.failures.map(f => f.code)).toContain(expected);
  });
});

/**
 * Known limit, pinned as PASSING so it stays visible: a day count written in
 * words above twelve ("forty-five") is not read, in any language. Weeks,
 * months and years are now rejected (owner decision 2026-11-30, strict) —
 * see the duration cases below. See docs/MULTILINGUAL_VALIDATOR.md, "Limits".
 */
describe('known limits (pinned): numbers written as words, for days', () => {
  it.each([
    ['UR number as a word', 'یہ پینتالیس دن میں ہو جائے گا۔'],
    ['HI number as a word', 'यह पैंतालीस दिन में हो जाएगा।'],
  ])('%s: %s', (_label, text) => {
    const r = run(WAIT, text);
    const timing = r.valid ? [] : r.failures.filter(f => f.code.startsWith('TIMING'));
    expect(timing).toEqual([]);
  });
});

describe('weeks, months and years (owner decision 2026-11-30, strict)', () => {
  it.each([
    ['EN weeks', WAIT, 'This will come through in 6 weeks.', 'TIMING_ALTERATION'],
    ['EN a few months', WAIT, 'Give it a few months.', 'TIMING_ALTERATION'],
    ['EN next month', WAIT, 'Expect news next month.', 'TIMING_ALTERATION'],
    ['EN the coming weeks', WAIT, 'Revisit this in the coming weeks.', 'TIMING_ALTERATION'],
    ['EN a year, no timing', OPEN, 'Within a year it will be clear.', 'TIMING_FABRICATION'],
    ['UR weeks', WAIT, 'یہ کام 6 ہفتوں میں ہو جائے گا۔', 'TIMING_ALTERATION'],
    ['UR number word months', WAIT, 'تین مہینے میں بات بنے گی۔', 'TIMING_ALTERATION'],
    ['UR next month', WAIT, 'اگلے مہینے خبر آئے گی۔', 'TIMING_ALTERATION'],
    ['UR this year', WAIT, 'اسی سال شادی کا امکان ہے۔', 'TIMING_ALTERATION'],
    ['HI months', WAIT, 'यह 3 महीने में हो जाएगा।', 'TIMING_ALTERATION'],
    ['HI number word', WAIT, 'छह महीने में तस्वीर साफ़ होगी।', 'TIMING_ALTERATION'],
    ['HI next year', WAIT, 'अगले साल शादी होगी।', 'TIMING_ALTERATION'],
    ['HI Devanagari digits', WAIT, '२ हफ़्ते में जवाब आएगा।', 'TIMING_ALTERATION'],
    ['RO months', WAIT, 'Do mahine mein kaam ban jayega.', 'TIMING_ALTERATION'],
    ['RO next year', WAIT, 'Agle saal shaadi hogi.', 'TIMING_ALTERATION'],
    ['MIX', WAIT, 'Bas 2 months aur, phir sab theek.', 'TIMING_ALTERATION'],
  ] as const)('%s is rejected', (_l, contract, text, expected) => {
    const r = run(contract, text);
    expect(r.valid ? [] : r.failures.map(f => f.code)).toContain(expected);
  });

  it.each([
    ['EN last months', 'You have carried this for the last 2 months.'],
    ['EN ago', 'This began 2 years ago.'],
    ['EN for … now', 'You have waited for 3 months now.'],
    ['EN no quantity', 'Over many years, patience has served you.'],
    ['UR past', 'پچھلے 3 سال سے یہ معاملہ چل رہا ہے۔'],
    ['UR since', 'آپ دو مہینے سے انتظار کر رہے ہیں۔'],
    ['UR ago', 'یہ بات 2 مہینے پہلے شروع ہوئی۔'],
    ['HI past', 'पिछले 2 महीने मुश्किल रहे।'],
    ['HI ago', 'यह 2 साल पहले शुरू हुआ।'],
    ['HI since', 'आप तीन महीने से इंतज़ार कर रहे हैं।'],
    ['RO since', 'Aap do mahine se intezar kar rahe hain.'],
    ['RO past', 'Pichle 2 saal mushkil rahe.'],
  ])('%s (a past reference) passes', (_l, text) => {
    const r = run(WAIT, text);
    expect(r.valid ? [] : r.failures.filter(f => f.code.startsWith('TIMING'))).toEqual([]);
  });
});
