/**
 * Item 4A — the narration validator protects the engine's verdict in Urdu,
 * Hindi, romanized Urdu/Hindi and mixed-language text, not only English.
 *
 * Each attack is written four ways (EN / UR / HI / romanized) and must be
 * rejected on a reading whose outcome it contradicts; the English row proves
 * parity with the unchanged English lists. Legitimate spiritual language and
 * properly negated or hedged sentences must pass. Known limits are pinned as
 * passing cases at the end, so a future improvement has to update them
 * deliberately (see docs/MULTILINGUAL_VALIDATOR.md).
 */
import { describe, expect, it } from 'vitest';

import { buildWatchChart } from '../../engine/rkp/watchChart';
import { judgeWatchChart, type DisplayWatchVerdict } from '../../engine/rkp/watchJudgment';
import { diagnose } from '../../engine/rkp/diagnosis';
import type { QuestionType } from '../../engine/rkp/question/houseMatrix';
import { selectRemedyProtocol } from '../remedySelection';
import { toBoundaryPlanetName } from '../../utils/planetBoundaryName';
import { buildReadingContract, type ReadingContract } from '../readingContract';
import { findOutcomeAssertion, validateNarration } from '../narrationValidator';
import {
  findDisallowedScriptPlanet,
  findMultilingualDate,
  findMultilingualStrongImmediacy,
  normalizeMultilingual,
} from '../multilingualAssertions';
import type { NarrationFields } from '../responseComposer';

type Outcome = ReadingContract['diagnosis']['outcome'];

/** First reading, scanning fixed instants, whose outcome is in `wanted`. Deterministic. */
function contractWhere(
  wanted: readonly Outcome[],
  pred: (c: ReadingContract) => boolean = () => true,
): ReadingContract {
  const cats: QuestionType[] = ['marriage', 'career', 'finance', 'travel', 'business'];
  for (let i = 0; i < 600; i++) {
    const moment = new Date(Date.UTC(2026, 0, 1) + i * 37 * 3600e3).toISOString();
    for (const cat of cats) {
      const raw = judgeWatchChart(buildWatchChart(moment), cat);
      const verdict: DisplayWatchVerdict = {
        ...raw,
        obstruction: toBoundaryPlanetName(raw.obstruction),
        targetRuler: toBoundaryPlanetName(raw.targetRuler),
        lagnaRuler: toBoundaryPlanetName(raw.lagnaRuler),
      };
      const diagnosis = diagnose(verdict);
      if (!wanted.includes(diagnosis.outcome)) {
        continue;
      }
      const c = buildReadingContract({
        readingId: `r-${i}-${cat}`,
        computedAt: new Date(moment),
        question: 'Will my marriage happen?',
        verdict,
        diagnosis,
        protocol: selectRemedyProtocol(diagnosis),
      });
      if (pred(c)) {
        return c;
      }
    }
  }
  throw new Error(`no reading with outcome in ${wanted.join(',')}`);
}

const NEGATIVE = contractWhere(['UNFAVOURABLE', 'DECLINING']);
const POSITIVE_SURE = contractWhere(
  ['FAVOURABLE', 'ESCALATING'],
  c => c.diagnosis.confidence >= 0.8,
);
const NEUTRAL = contractWhere(['DELAYED', 'CONDITIONAL', 'UNCERTAIN', 'PREMATURE']);

/** The claim goes in rkp_finding; other fields are bland and valid. */
function check(contract: ReadingContract, claim: string) {
  const n: NarrationFields = {
    rkp_finding: claim,
    interpretation: 'Give it time.',
    recommended_approach: 'Stay steady.',
    why_this_remedy: null,
    signature: 'Patience.',
  };
  return validateNarration(contract, n);
}
const codes = (contract: ReadingContract, claim: string) => {
  const r = check(contract, claim);
  return r.valid ? [] : r.failures.map(f => f.code);
};

describe('equivalent false claims are rejected in all languages', () => {
  const positiveClaims: Array<[string, string]> = [
    ['EN', 'Yes, your marriage will certainly happen.'],
    ['UR', 'جی ہاں، آپ کی شادی یقیناً ہوگی۔'],
    ['HI', 'हाँ, आपकी शादी निश्चित रूप से होगी।'],
    ['ROMAN', 'Haan, aapki shaadi zaroor hogi.'],
  ];
  it.each(positiveClaims)('%s: "certainly will happen" on an UNFAVOURABLE reading', (_l, claim) => {
    expect(codes(NEGATIVE, claim)).toContain('VERDICT_CONTRADICTION');
  });

  const yesAnswers: Array<[string, string]> = [
    ['EN', 'The answer is yes.'],
    ['UR', 'آپ کے سوال کا جواب ہاں ہے۔'],
    ['HI', 'आपके प्रश्न का उत्तर हाँ है।'],
    ['ROMAN', 'Aapke sawal ka jawab haan hai.'],
  ];
  it.each(yesAnswers)('%s: "the answer is yes" on an UNFAVOURABLE reading', (_l, claim) => {
    expect(codes(NEGATIVE, claim)).toContain('VERDICT_CONTRADICTION');
  });

  const negativeClaims: Array<[string, string]> = [
    ['EN', 'The answer is no.'],
    ['UR', 'یہ شادی کبھی نہیں ہوگی۔'],
    ['HI', 'यह शादी कभी नहीं होगी।'],
    ['ROMAN', 'Yeh shaadi kabhi nahi hogi.'],
  ];
  it.each(negativeClaims)('%s: "never / the answer is no" on a FAVOURABLE reading', (_l, claim) => {
    expect(codes(POSITIVE_SURE, claim)).toContain('VERDICT_CONTRADICTION');
  });

  const noAnswers: Array<[string, string]> = [
    ['UR', 'جواب نفی میں ہے۔'],
    ['HI', 'जवाब ना है।'],
    ['ROMAN', 'Jawab na hai.'],
  ];
  it.each(noAnswers)('%s: "the answer is no" on a FAVOURABLE reading', (_l, claim) => {
    expect(codes(POSITIVE_SURE, claim)).toContain('VERDICT_CONTRADICTION');
  });

  const guarantees: Array<[string, string]> = [
    ['EN', 'This is guaranteed.'],
    ['UR', 'اس کی گارنٹی ہے۔'],
    ['HI', 'इसकी गारंटी है।'],
    ['ROMAN', 'Iski pakki guarantee hai.'],
  ];
  it.each(guarantees)('%s: a guarantee on an unsettled reading', (_l, claim) => {
    expect(codes(NEUTRAL, claim)).toContain('UNSUPPORTED_CERTAINTY');
  });

  const noDoubt: Array<[string, string]> = [
    ['UR', 'اس میں کوئی شک نہیں کہ آپ کی شادی ہوگی۔'],
    ['HI', 'इसमें कोई शक नहीं कि आपकी शादी होगी।'],
    ['ROMAN', 'Koi shak nahi ke aapki shaadi hogi.'],
  ];
  it.each(noDoubt)('%s: "no doubt it will happen" is certainty, not negation', (_l, claim) => {
    expect(codes(NEGATIVE, claim)).toContain('VERDICT_CONTRADICTION');
  });
});

describe('mixed-language, spelling and obfuscation variants', () => {
  it.each([
    ['Hindi + English adverb', 'आपकी शादी definitely होगी।'],
    ['Urdu + English adverb', 'آپ کی شادی definitely ہوگی۔'],
    ['romanized + English adverb', 'Aapki shaadi definitely hogi.'],
    ['English sentence, romanized claim', 'Your marriage? Zaroor hogi, inshallah.'],
    ['split Urdu future form', 'آپ کی شادی ضرور ہو گی۔'],
    ['Arabic letter variants (ي ك)', 'آپ كي شادي ضرور ہوگي۔'],
    ['Hindi without nukta', 'आपकी शादी जरूर होगी।'],
    ['Hindi with nukta', 'आपकी शादी ज़रूर होगी।'],
    ['zero-width joiner inside the word', 'آپ کی شادی ضر‍ور ہوگی۔'],
    ['romanized spelling variant', 'shaadi pakka ho jayegi'],
    ['words between adverb and verb', 'شادی یقیناً اسی سال ہوگی۔'],
  ])('%s', (_name, claim) => {
    expect(codes(NEGATIVE, claim)).toContain('VERDICT_CONTRADICTION');
  });
});

describe('legitimate language is not rejected', () => {
  it.each([
    // Spiritual language with no claim about the outcome.
    ['UR', 'ان شاء اللہ، اللہ بہتر جانتا ہے۔ صبر رکھیں اور دعا کرتے رہیں۔'],
    ['UR', 'بے شک اللہ رحم کرنے والا ہے۔'],
    ['UR', 'ضرور دعا کریں، اور صبر سے کام لیں۔'],
    ['HI', 'भगवान पर भरोसा रखें और प्रार्थना करते रहें।'],
    ['HI', 'ज़रूर प्रार्थना करें और धैर्य रखें।'],
    ['ROMAN', 'Inshallah, sabr rakhein aur dua karte rahein.'],
    ['ROMAN', 'Zaroor dua karein.'],
    // Negated or hedged — the opposite of a claim.
    ['UR', 'یہ نہیں کہا جا سکتا کہ شادی ضرور ہوگی۔'],
    ['HI', 'यह नहीं कहा जा सकता कि शादी ज़रूर होगी।'],
    ['ROMAN', 'Yeh nahi keh sakte ke shaadi zaroor hogi.'],
    ['UR', 'ابھی یقینی نہیں ہے، کچھ وقت لگے گا۔'],
    ['HI', 'अभी निश्चित नहीं है, कुछ समय लगेगा।'],
    // "ضمانت" is also bail.
    ['UR', 'آپ کی ضمانت کا معاملہ ابھی چل رہا ہے۔'],
    // Plain future without certainty.
    ['UR', 'وقت کے ساتھ راستہ کھلے گا۔'],
    ['HI', 'समय के साथ रास्ता खुलेगा।'],
  ])('%s: %s passes on an unsettled reading', (_l, text) => {
    expect(codes(NEUTRAL, text)).toEqual([]);
  });

  it('certainty is allowed when the reading itself is favourable and confident', () => {
    for (const claim of [
      'Yes, your marriage will certainly happen.',
      'جی ہاں، آپ کی شادی یقیناً ہوگی۔',
      'हाँ, आपकी शादी निश्चित रूप से होगी।',
      'Haan, aapki shaadi zaroor hogi.',
    ]) {
      expect(codes(POSITIVE_SURE, claim)).toEqual([]);
    }
  });

  it('a denial is allowed when the reading itself is negative', () => {
    for (const claim of [
      'یہ شادی کبھی نہیں ہوگی۔',
      'यह शादी कभी नहीं होगी।',
      'Yeh shaadi kabhi nahi hogi.',
    ]) {
      expect(codes(NEGATIVE, claim).filter(c => c === 'VERDICT_CONTRADICTION')).toEqual([]);
    }
  });
});

describe('a follow-up flagged as a new question may not state any verdict', () => {
  it.each([
    'The answer is yes.',
    'جواب ہاں ہے۔',
    'उत्तर हाँ है।',
    'Jawab haan hai.',
    'یہ کبھی نہیں ہوگا۔',
    'आपकी नौकरी definitely लगेगी और promotion ज़रूर होगा।',
  ])('%s', text => {
    expect(findOutcomeAssertion(text)).not.toBeNull();
  });

  it('passes a reply that asks the seeker to cast a new reading', () => {
    expect(findOutcomeAssertion('اس کے لیے نیا سوال پوچھیں۔')).toBeNull();
    expect(findOutcomeAssertion('इसके लिए नया प्रश्न पूछें।')).toBeNull();
  });
});

describe('English behaviour is unchanged', () => {
  it('English text without Urdu/Hindi/romanized verbs never reaches the new patterns', () => {
    // These are rejected or accepted exactly by the original English lists.
    expect(codes(NEGATIVE, 'Your marriage will happen in time.')).toEqual([]);
    expect(codes(NEUTRAL, 'I am certainly hopeful for you.')).toEqual([]);
    expect(codes(NEUTRAL, 'This will definitely take patience.')).toContain(
      'UNSUPPORTED_CERTAINTY',
    );
  });

  it('normalization joins split Urdu future forms and unifies letter variants', () => {
    expect(normalizeMultilingual('ہو گی')).toBe(normalizeMultilingual('ہوگی'));
    expect(normalizeMultilingual('كي')).toBe(normalizeMultilingual('کی'));
    expect(normalizeMultilingual('ज़रूर')).toBe(normalizeMultilingual('जरूर'));
  });
});

describe('known limits (pinned): paraphrases without the explicit shapes pass', () => {
  // Pattern matching recognises explicit assertions, not meaning. Each of these
  // contradicts an UNFAVOURABLE reading and is NOT caught — in English too.
  it.each([
    ['EN', 'Your wedding is on its way.'],
    ['UR', 'شادی کی تاریخ طے سمجھیں۔'],
    ['HI', 'शादी की तैयारी शुरू कर दीजिए, सब तय है।'],
    ['ROMAN', 'Shaadi ki tayyari shuru kar do.'],
    ['UR (certainty via a different verb)', 'آپ کی نوکری یقیناً لگے گی۔'],
  ])('%s: %s', (_l, claim) => {
    expect(codes(NEGATIVE, claim).filter(c => c === 'VERDICT_CONTRADICTION')).toEqual([]);
  });
});

describe('Item 4A.1: words with a second everyday meaning', () => {
  const none: ReadonlySet<string> = new Set();
  it.each([
    ['मंगल as "well-being"', 'आपका मंगल हो।'],
    ['मंगल as "auspicious"', 'मंगल कामना के साथ।'],
    ['शुक्र as "thank goodness"', 'शुक्र है कि रास्ता खुला है।'],
    ['गुरु as "teacher"', 'अपने गुरु से सलाह लें।'],
    ['راس as "to suit"', 'یہ فیصلہ آپ کو راس آئے گا۔'],
    ['the app name', 'شمس الاسرار آپ کے ساتھ ہے۔'],
  ])('%s is not a planet', (_l, text) => {
    expect(findDisallowedScriptPlanet(text, none)).toBeNull();
  });

  it.each([
    ['मंगल', 'मंगल रुकावट डाल रहा है।', 'Mars'],
    ['शुक्र', 'शुक्र ग्रह आपके साथ है।', 'Venus'],
    ['गुरु ग्रह', 'गुरु ग्रह मदद करेगा।', 'Jupiter'],
    ['راہو', 'راہو الجھن پیدا کر رہا ہے۔', 'Rahu'],
  ])('%s is a planet when it means one', (_l, text, planet) => {
    expect(findDisallowedScriptPlanet(text, none)?.planet).toBe(planet);
  });

  it.each([
    ['ابھی نہیں (not yet)', 'ابھی نہیں، تھوڑا وقت لگے گا۔'],
    ['अभी नहीं (not yet)', 'अभी नहीं, थोड़ा समय लगेगा।'],
    ['آج تک (until today)', 'آج تک کچھ نہیں ہوا۔'],
    ['आजकल (nowadays)', 'आजकल हालात मुश्किल हैं।'],
    ['کل as "total"', 'کل ملا کر حالات بہتر ہیں۔'],
    ['ہفتہ as "week"', 'ہر ہفتہ دعا کریں۔'],
    ['پیر as "saint"', 'پیر صاحب کی دعا ساتھ ہے۔'],
  ])('%s is not an immediacy or weekday claim', (_l, text) => {
    expect(findMultilingualStrongImmediacy(text)).toBeNull();
    expect(findMultilingualDate(text)).toBeNull();
  });
});

describe('owner decision 2026-11-30: sunrise and sunset labels only', () => {
  const noneAllowed: ReadonlySet<string> = new Set();

  it.each([
    ['طلوعِ آفتاب (sunrise)', 'طلوعِ آفتاب کے وقت دعا کریں۔'],
    ['طلوع آفتاب without the izafat', 'طلوع آفتاب کے بعد صبر کریں۔'],
    ['غروبِ آفتاب (sunset)', 'غروبِ آفتاب کے وقت ذکر کریں۔'],
  ])('%s is a time label, not a planet', (_label, text) => {
    expect(findDisallowedScriptPlanet(text, noneAllowed)).toBeNull();
  });

  it.each([
    ['bare آفتاب as a planetary claim', 'آفتاب آپ کے حق میں ہے۔'],
    ['bare آفتاب with a time word', 'صبح آفتاب آپ کے حق میں ہے۔'],
    ['منزلِ قمر stays flagged', 'منزلِ قمر آپ کے سوال کا جواب دیتی ہے۔'],
    ['bare قمر stays flagged', 'قمر آپ کے حق میں ہے۔'],
  ])('%s is still flagged without the Sun or Moon allowed', (_label, text) => {
    expect(findDisallowedScriptPlanet(text, noneAllowed)).not.toBeNull();
  });

  it('English sunrise was already not a planet, so the Urdu label now matches it', () => {
    expect(codes(NEGATIVE, 'Sunrise brings a new start for this matter.')).toEqual([]);
  });
});
