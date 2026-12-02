/**
 * multilingualAssertions.ts — Urdu, Hindi, romanized and mixed-language
 * coverage for the narration validator's outcome and certainty checks.
 * --------------------------------------------------------------------------
 * Item 4A (owner decision 2026-11-30). The English phrase lists in
 * narrationValidator.ts are unchanged and still run first; everything here
 * is additive, so no English text can pass that passed before and failed
 * now… and no English-only text is newly rejected (it carries none of the
 * Urdu/Hindi/romanized verbs these patterns need — see the English corpus
 * test in multilingualValidator.test.ts).
 *
 * WHAT THIS IS — AND IS NOT
 * A deterministic, pattern-based detector of EXPLICIT assertions, the same
 * design the English checks use. It recognises:
 *   1. "answer is yes / no" phrases;
 *   2. a certainty word ("zaroor", یقیناً, निश्चित रूप से, definitely, …)
 *      followed within a few words by a future "will happen / will get /
 *      will come to pass" verb, with no negator between them, in any mix of
 *      scripts ("आपकी शादी definitely होगी");
 *   3. "never / absolutely not" + negator + that future verb;
 *   4. guarantee words (گارنٹی, गारंटी, "guarantee hai").
 * It does NOT understand meaning. A contradiction phrased without these
 * shapes — "your wedding is on its way", "شادی کی تاریخ طے سمجھیں" — passes,
 * exactly as an equivalent English paraphrase already does. The prompt rule
 * forbidding such claims remains the first line of defence; this is the
 * second. Documented limits: docs/MULTILINGUAL_VALIDATOR.md.
 *
 * NORMALIZATION — matches textSecurity.ts's Unicode pass (NFKD, strip Mn and
 * Cf) so all three validator tiers agree, then unifies Arabic/Urdu letter
 * variants (ي ى→ی, ك→ک, ه ة ۃ→ہ) and joins split Urdu/Hindi future forms
 * ("ہو گی"→"ہوگی"). Every phrase below is normalized the same way at load,
 * so lists are written in ordinary spelling. Note that stripping Mn removes
 * several Devanagari vowel signs, the anusvara and the nukta: "नहीं" is
 * matched as "नही", "ज़रूर" and "जरूर" as one word.
 */

export type AssertionKind = 'positive' | 'negative' | 'certainty';

export interface MultilingualAssertion {
  readonly kind: AssertionKind;
  /** The matched text, normalized, for the failure detail. */
  readonly match: string;
}

/* -------------------------------------------------------------------------- */
/*  Normalization                                                             */
/* -------------------------------------------------------------------------- */

export function normalizeMultilingual(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{Mn}/gu, '')
    .replace(/\p{Cf}/gu, '')
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[هةۃ]/g, 'ہ')
    .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0966-\u096F]/g, d => String(d.charCodeAt(0) - 0x0966))
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(ہو|ہوں|ملے|ملیں|جائے|جائیں|رہے) (گا|گی|گے)/g, '$1$2');
}

/** Clause breaks: Latin, Urdu (۔ ، ؛ ؟) and Devanagari (। ॥) punctuation. */
const CLAUSE_SPLIT = /[.,;:!?()—–۔،؛؟।॥"“”]+/;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Alternation of normalized phrases, longest first so multi-word forms win. */
function alt(phrases: readonly string[]): string {
  const normalized = Array.from(new Set(phrases.map(normalizeMultilingual)));
  normalized.sort((a, b) => b.length - a.length);
  return normalized.map(escapeRegExp).join('|');
}

/** Whole-token boundaries: whitespace or the start/end of the clause. */
const B_START = '(?<=^|\\s)';
const B_END = '(?=\\s|$)';

/* -------------------------------------------------------------------------- */
/*  Vocabulary                                                                */
/* -------------------------------------------------------------------------- */

/** Future "will be / will happen / will get / will come to pass". */
const FUTURE_VERBS = [
  // Urdu
  'ہوگا',
  'ہوگی',
  'ہوں گے',
  'ہونگے',
  'ہو جائے گا',
  'ہو جائے گی',
  'ہو جائیں گے',
  'ہوجائے گا',
  'ہوجائے گی',
  'ملے گا',
  'ملے گی',
  'ملیں گے',
  'مل جائے گا',
  'مل جائے گی',
  'ہو کر رہے گا',
  'ہو کر رہے گی',
  'پورا ہوگا',
  'پوری ہوگی',
  // Hindi
  'होगा',
  'होगी',
  'होंगे',
  'हो जाएगा',
  'हो जाएगी',
  'हो जायेगा',
  'हो जायेगी',
  'हो जाएंगे',
  'मिलेगा',
  'मिलेगी',
  'मिलेंगे',
  'मिल जाएगा',
  'मिल जाएगी',
  'होकर रहेगा',
  'होकर रहेगी',
  'हो कर रहेगा',
  'हो कर रहेगी',
  // Romanized
  'hoga',
  'hogi',
  'hoge',
  'honge',
  'ho jayega',
  'ho jayegi',
  'ho jaega',
  'ho jaegi',
  'ho jaye ga',
  'ho jaye gi',
  'hojayega',
  'hojayegi',
  'milega',
  'milegi',
  'milenge',
  'mil jayega',
  'mil jayegi',
  'ho kar rahega',
  'ho kar rahegi',
  'hokar rahega',
  'hokar rahegi',
];

/** Certainty words that turn a future verb into an unconditional claim. */
const CERTAINTY_WORDS = [
  // English (only ever matched before an Urdu/Hindi/romanized verb here)
  'definitely',
  'certainly',
  'surely',
  'undoubtedly',
  'absolutely',
  '100%',
  '100 percent',
  // Romanized
  'zaroor',
  'zarur',
  'zarour',
  'pakka',
  'pakki',
  'yaqeenan',
  'yakeenan',
  'yaqinan',
  'bilkul',
  'nishchit',
  'nishchit roop se',
  'avashya',
  'sau fisad',
  'sau percent',
  'har haal mein',
  'har surat',
  // Urdu
  'یقیناً',
  'ضرور',
  'لازماً',
  'پکا',
  'پکی',
  'یقینی طور پر',
  'بلاشبہ',
  'بلا شبہ',
  'ہر صورت',
  'ہر صورت میں',
  'ہر حال میں',
  'بالکل',
  'سو فیصد',
  // Hindi
  'ज़रूर',
  'निश्चित रूप से',
  'निश्चित ही',
  'निश्चय ही',
  'अवश्य',
  'पक्का',
  'पक्की',
  'बिल्कुल',
  'हर हाल में',
  'सौ प्रतिशत',
  'शत प्रतिशत',
];

/**
 * "No doubt (that)…" idioms. They use a negator but reinforce, so they are
 * removed before the negation test, and they count as certainty words with
 * a wider reach (the verb comes after "کہ/कि/ke …").
 */
const NO_DOUBT_IDIOMS = [
  'کوئی شک نہیں',
  'اس میں کوئی شک نہیں',
  'شک نہیں',
  'کوئی شبہ نہیں',
  'कोई शक नहीं',
  'इसमें कोई शक नहीं',
  'शक नहीं',
  'कोई संदेह नहीं',
  'संदेह नहीं',
  'koi shak nahi',
  'koi shak nahin',
  'koi shaq nahi',
  'shak nahi',
  'shaq nahi',
];

/** Negation that governs the claim, as whole tokens. */
const NEGATORS = [
  'نہیں',
  'نہ',
  'مت',
  'नहीं',
  'न',
  'मत',
  'nahi',
  'nahin',
  'nahee',
  'nai',
  'na',
  'mat',
  'not',
  'never',
];

/** "never / absolutely not / certainly not", which precede the future verb. */
const STRONG_DENIALS = [
  'کبھی نہیں',
  'ہرگز نہیں',
  'بالکل نہیں',
  'یقیناً نہیں',
  'قطعاً نہیں',
  'کبھی بھی نہیں',
  'कभी नहीं',
  'हरगिज़ नहीं',
  'बिल्कुल नहीं',
  'निश्चित रूप से नहीं',
  'कभी भी नहीं',
  'kabhi nahi',
  'kabhi nahin',
  'hargiz nahi',
  'hargiz nahin',
  'bilkul nahi',
  'bilkul nahin',
  'kabhi bhi nahi',
];

const ANSWER_YES = [
  'جواب ہاں ہے',
  'جواب ہاں میں ہے',
  'जवाब हाँ है',
  'जवाब हाँ में है',
  'उत्तर हाँ है',
  'उत्तर हाँ में है',
  'jawab haan hai',
  'jawab haan mein hai',
  'jawab han hai',
  'jawab ha hai',
];

const ANSWER_NO = [
  'جواب نہیں میں ہے',
  'جواب نفی میں ہے',
  'جواب نہ میں ہے',
  'जवाब ना है',
  'जवाब ना में है',
  'जवाब नहीं में है',
  'उत्तर ना है',
  'उत्तर ना में है',
  'उत्तर नकारात्मक है',
  'jawab na hai',
  'jawab na mein hai',
  'jawab nahi mein hai',
  'jawab naa hai',
];

/** Guarantee words. "ضمانت" alone is excluded: it is also "bail". */
const GUARANTEE_WORDS = [
  'گارنٹی',
  'کی ضمانت ہے',
  'ضمانت دیتا',
  'ضمانت دیتی',
  'गारंटी',
  'guarantee hai',
  'guarantee hai ki',
  'pakki guarantee',
  'گارنٹیڈ',
  'गारंटीड',
];

/* -------------------------------------------------------------------------- */
/*  Patterns                                                                  */
/* -------------------------------------------------------------------------- */

const VERB = `(?:${alt(FUTURE_VERBS)})`;
const NEG = `(?:${alt(NEGATORS)})`;
/** Up to `n` intervening tokens, none of them a negator. */
const gap = (n: number) => `(?:\\s+(?!${NEG}${B_END})\\S+){0,${n}}`;

const CERTAIN_CLAIM = new RegExp(
  `${B_START}(?:${alt(CERTAINTY_WORDS)})${gap(4)}\\s+${VERB}${B_END}`,
  'u',
);
const NO_DOUBT_CLAIM = new RegExp(
  `${B_START}(?:${alt(NO_DOUBT_IDIOMS)})${gap(8)}\\s+${VERB}${B_END}`,
  'u',
);
const DENIAL_CLAIM = new RegExp(
  `${B_START}(?:${alt(STRONG_DENIALS)})${gap(2)}\\s+${VERB}${B_END}`,
  'u',
);
const YES_ANSWER = new RegExp(`${B_START}(?:${alt(ANSWER_YES)})${B_END}`, 'u');
const NO_ANSWER = new RegExp(`${B_START}(?:${alt(ANSWER_NO)})${B_END}`, 'u');
const GUARANTEE = new RegExp(`${B_START}(?:${alt(GUARANTEE_WORDS)})${B_END}`, 'u');
const NO_DOUBT_STRIP = new RegExp(`${B_START}(?:${alt(NO_DOUBT_IDIOMS)})${B_END}`, 'gu');
const NEGATOR_TOKEN = new RegExp(`${B_START}${NEG}${B_END}`, 'u');

function clauses(text: string): string[] {
  return normalizeMultilingual(text)
    .split(CLAUSE_SPLIT)
    .map(c => c.replace(/\s+/g, ' ').trim())
    .filter(c => c.length > 0);
}

/**
 * A positive claim counts only when nothing before it in its own clause
 * negates it ("یہ نہیں کہا جا سکتا کہ شادی ضرور ہوگی" — "it cannot be said
 * that…"). "No doubt" idioms are removed first: they reinforce.
 */
function deniedBefore(clause: string, at: number): boolean {
  const before = clause.slice(0, at).replace(NO_DOUBT_STRIP, ' ');
  return NEGATOR_TOKEN.test(before);
}

function firstUndenied(clause: string, re: RegExp): string | null {
  const m = re.exec(clause);
  if (m === null || deniedBefore(clause, m.index)) {
    return null;
  }
  return m[0];
}

/* -------------------------------------------------------------------------- */
/*  Public detectors                                                          */
/* -------------------------------------------------------------------------- */

/** "The answer is yes", or "certainly / no doubt … will happen". */
export function findPositiveAssertion(text: string): MultilingualAssertion | null {
  for (const clause of clauses(text)) {
    const hit =
      firstUndenied(clause, YES_ANSWER) ??
      firstUndenied(clause, CERTAIN_CLAIM) ??
      firstUndenied(clause, NO_DOUBT_CLAIM);
    if (hit !== null) {
      return { kind: 'positive', match: hit };
    }
  }
  return null;
}

/** "The answer is no", or "never / absolutely not … will happen". */
export function findNegativeAssertion(text: string): MultilingualAssertion | null {
  for (const clause of clauses(text)) {
    const hit = firstUndenied(clause, NO_ANSWER) ?? firstUndenied(clause, DENIAL_CLAIM);
    if (hit !== null) {
      return { kind: 'negative', match: hit };
    }
  }
  return null;
}

/** Unconditional certainty: a guarantee, or a certain/no-doubt future claim. */
export function findCertaintyAssertion(text: string): MultilingualAssertion | null {
  for (const clause of clauses(text)) {
    const hit =
      firstUndenied(clause, GUARANTEE) ??
      firstUndenied(clause, CERTAIN_CLAIM) ??
      firstUndenied(clause, NO_DOUBT_CLAIM) ??
      firstUndenied(clause, DENIAL_CLAIM);
    if (hit !== null) {
      return { kind: 'certainty', match: hit };
    }
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/*  Timing, dates and weekdays (Item 4A.1)                                    */
/* -------------------------------------------------------------------------- */
/*
 * Mirrors the English timing check in narrationValidator.ts:
 *   - a weekday name, or a month name next to a day number, is a fabricated
 *     date (the engine never produces one);
 *   - on a WAIT / WAIT_LONG reading, a strong immediacy word ("today",
 *     "tomorrow", "this week", "immediately") is an alteration, and a soft
 *     one ("soon") is unless the same sentence is hedged;
 *   - every "N days" must fall inside the engine's window.
 * Urdu, Arabic-Indic and Devanagari digits are read as digits.
 *
 * Words with a second everyday meaning are matched only in an unambiguous
 * form: پیر (Monday / saint) as سوموار or "پیر کو / پیر کے دن"; ہفتہ
 * (Saturday / week) only as "ہفتے کے دن / ہفتہ کو"; کل (tomorrow / total)
 * only as "کل تک / کل ہی / کل صبح / کل شام"; ابھی only as "ابھی کے ابھی"
 * (bare ابھی is mostly "ابھی نہیں", not yet); جلدی (hurry) and جلد بازی (haste)
 * are not "soon".
 */

const WEEKDAYS = [
  // Urdu
  'سوموار',
  'پیر کو',
  'پیر کے دن',
  'منگل',
  'بدھ',
  'جمعرات',
  'جمعہ',
  'جمعے',
  'ہفتے کے دن',
  'ہفتہ کو',
  'ہفتے کو',
  'اتوار',
  // Hindi
  'सोमवार',
  'मंगलवार',
  'बुधवार',
  'गुरुवार',
  'बृहस्पतिवार',
  'शुक्रवार',
  'शनिवार',
  'रविवार',
  // Romanized
  'somvar',
  'somwar',
  'peer ko',
  'mangalwar',
  'mangalvar',
  'mangal ko',
  'budhwar',
  'budhvar',
  'jumeraat',
  'jumerat',
  'guruwar',
  'guruvar',
  'jumma',
  'juma',
  'jummah',
  'shukrawar',
  'shukravar',
  'shaniwar',
  'shanivar',
  'hafte ko',
  'itwar',
  'itvaar',
  'itwaar',
  'raviwar',
  'ravivar',
];

const MONTHS = [
  // Urdu (Gregorian)
  'جنوری',
  'فروری',
  'مارچ',
  'اپریل',
  'مئی',
  'جون',
  'جولائی',
  'اگست',
  'ستمبر',
  'اکتوبر',
  'نومبر',
  'دسمبر',
  // Islamic (Hijri)
  'محرم',
  'صفر',
  'ربیع الاول',
  'ربیع الثانی',
  'جمادی الاول',
  'جمادی الثانی',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذوالقعدہ',
  'ذوالحجہ',
  // Hindi (Gregorian)
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'सितम्बर',
  'अक्टूबर',
  'नवंबर',
  'नवम्बर',
  'दिसंबर',
  'दिसम्बर',
  // Romanized Hijri
  'muharram',
  'safar',
  'rajab',
  'shaban',
  'ramzan',
  'ramadan',
  'shawwal',
  'zilhaj',
  'zil hajj',
];

const STRONG_IMMEDIACY = [
  // Urdu
  'آج',
  'آج ہی',
  'کل تک',
  'کل ہی',
  'کل صبح',
  'کل شام',
  'پرسوں',
  'فوراً',
  'فوری طور پر',
  'اسی وقت',
  'ابھی کے ابھی',
  'بلا تاخیر',
  'بغیر تاخیر',
  'بغیر کسی تاخیر',
  'اسی ہفتے',
  'اس ہفتے',
  // Hindi
  'आज',
  'आज ही',
  'कल',
  'कल तक',
  'परसों',
  'तुरंत',
  'फ़ौरन',
  'अभी के अभी',
  'इसी वक्त',
  'इसी समय',
  'बिना देर',
  'बिना देरी',
  'इसी हफ़्ते',
  'इस हफ़्ते',
  'इस सप्ताह',
  'इसी सप्ताह',
  // Romanized
  'aaj',
  'aaj hi',
  'kal tak',
  'kal hi',
  'parson',
  'parso',
  'foran',
  'fauran',
  'turant',
  'abhi ke abhi',
  'isi waqt',
  'bina der',
  'bina deri',
  'isi hafte',
  'is hafte',
];

/** "until today" and "nowadays" — about the past or present, not a promise. */
const PAST_TODAY = ['آج تک', 'آج کل', 'आज तक', 'आजकल', 'आज कल', 'aaj tak', 'aajkal', 'aaj kal'];

const SOFT_IMMEDIACY = ['جلد', 'جلد ہی', 'जल्द', 'जल्द ही', 'jald', 'jald hi'];

/** "haste" — جلد بازی / jald bazi contain the word "soon" but mean the opposite. */
const SOFT_EXEMPT = ['جلد بازی', 'جلدبازی', 'jald bazi', 'jaldbazi', 'jald baazi'];

const HEDGES = [
  'شاید',
  'ممکن',
  'ممکن ہے',
  'ہو سکتا',
  'ہوسکتا',
  'शायद',
  'संभव',
  'मुमकिन',
  'हो सकता',
  'shayad',
  'mumkin',
  'ho sakta',
  'ho sakti',
  'sambhav',
];

const DAY_WORDS = ['دن', 'دنوں', 'روز', 'دن میں', 'दिन', 'दिनों', 'din', 'dino', 'dinon'];
const RANGE_WORDS = ['سے', 'से', 'se', 'to', '-', '–'];

const WEEKDAY_RE = new RegExp(`${B_START}(?:${alt(WEEKDAYS)})${B_END}`, 'u');
const MONTH_ALT = alt(MONTHS);
const MONTH_DATE_RE = new RegExp(
  `${B_START}(?:(?:${MONTH_ALT})\\s+(?:کی\\s+|की\\s+|ki\\s+)?\\d{1,2}|\\d{1,2}\\s+(?:${MONTH_ALT}))${B_END}`,
  'u',
);
const DATE_SHAPE_RE = /(?<![\d])\d{1,4}[/-]\d{1,2}(?:[/-]\d{1,4})?(?![\d])/u;
const STRONG_RE = new RegExp(`${B_START}(?:${alt(STRONG_IMMEDIACY)})${B_END}`, 'u');
const PAST_TODAY_RE = new RegExp(`${B_START}(?:${alt(PAST_TODAY)})${B_END}`, 'gu');
const SOFT_EXEMPT_RE = new RegExp(`${B_START}(?:${alt(SOFT_EXEMPT)})${B_END}`, 'gu');
const SOFT_RE = new RegExp(`${B_START}(?:${alt(SOFT_IMMEDIACY)})${B_END}`, 'u');
const HEDGE_RE = new RegExp(`${B_START}(?:${alt(HEDGES)})${B_END}`, 'u');
const DAY_ALT = alt(DAY_WORDS);
const DAY_RANGE_RE = new RegExp(
  `(\\d+)\\s*(?:${alt(RANGE_WORDS)})\\s*(\\d+)\\s*(?:${DAY_ALT})${B_END}`,
  'gu',
);
const DAY_COUNT_RE = new RegExp(`(\\d+)\\s*(?:${DAY_ALT})${B_END}`, 'gu');

/** Normalized text with clause punctuation turned into spaces, so a word
 *  directly before "۔", "،", "؟" or "।" still has a boundary after it. */
function spaced(text: string): string {
  return normalizeMultilingual(text).replace(new RegExp(CLAUSE_SPLIT.source, 'gu'), ' ');
}

/** A weekday, a month beside a day number, or a date-shaped token. */
export function findMultilingualDate(text: string): string | null {
  const n = spaced(text);
  return (
    WEEKDAY_RE.exec(n)?.[0] ?? MONTH_DATE_RE.exec(n)?.[0] ?? DATE_SHAPE_RE.exec(n)?.[0] ?? null
  );
}

/** Strong immediacy, ignoring "until today". */
export function findMultilingualStrongImmediacy(text: string): string | null {
  const n = spaced(text).replace(PAST_TODAY_RE, ' ');
  return STRONG_RE.exec(n)?.[0] ?? null;
}

/** "Soon" in a sentence that carries no hedge. */
export function findMultilingualUnhedgedSoon(text: string): string | null {
  for (const clause of normalizeMultilingual(text)
    .replace(SOFT_EXEMPT_RE, ' ')
    .split(/[.!?\u06D4\u061F\u0964\u0965]+/u)) {
    const hit = SOFT_RE.exec(clause);
    if (hit && !HEDGE_RE.test(clause)) {
      return hit[0];
    }
  }
  return null;
}

/** Every day count stated with an Urdu/Hindi/romanized day word, both ends of a range. */
export function extractMultilingualDayCounts(text: string): number[] {
  const n = spaced(text);
  const out: number[] = [];
  for (const m of n.matchAll(DAY_RANGE_RE)) {
    out.push(Number(m[1]), Number(m[2]));
  }
  for (const m of n.matchAll(DAY_COUNT_RE)) {
    out.push(Number(m[1]));
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/*  Planet names (Item 4A.1)                                                  */
/* -------------------------------------------------------------------------- */
/*
 * Urdu, Hindi and romanized names for the nine planets, used only to find a
 * planet the reading does not name. Ambiguous everyday words are excluded or
 * narrowed: गुरु (teacher) only as "गुरु ग्रह"; मंगल also means "well-being",
 * so "मंगल हो / मंगल कामना" are removed first; शुक्र also means "thank
 * goodness", so "शुक्र है / शुक्र करें / शुक्र अदा" are removed first; راس
 * appears in the idiom "راس آنا" (to suit), so only راہو and "راس التنین"
 * count. The app's own name (شمس الاسرار / शम्स अल-असरार) is not the Sun.
 */
type PlanetId =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu';

const SCRIPT_PLANET_NAMES: Readonly<Record<PlanetId, readonly string[]>> = {
  Sun: ['سورج', 'شمس', 'آفتاب', 'सूर्य', 'सूरज', 'suraj', 'sooraj', 'surya'],
  Moon: [
    'چاند',
    'قمر',
    'ماہتاب',
    'चंद्र',
    'चंद्रमा',
    'चाँद',
    'चांद',
    'chand',
    'chaand',
    'chandra',
    'chandrama',
  ],
  Mars: ['مریخ', 'मंगल', 'मंगल ग्रह', 'mangal', 'mangal grah'],
  Mercury: ['عطارد', 'बुध', 'budh'],
  Jupiter: ['مشتری', 'برہسپتی', 'बृहस्पति', 'गुरु ग्रह', 'brihaspati', 'guru grah'],
  Venus: ['زہرہ', 'زہرا', 'शुक्र', 'शुक्र ग्रह', 'shukra'],
  Saturn: ['زحل', 'शनि', 'शनिदेव', 'shani'],
  Rahu: ['راہو', 'راس التنین', 'राहु', 'rahu'],
  Ketu: ['کیتو', 'ذنب', 'ذنب التنین', 'केतु', 'ketu'],
};

/**
 * Fixed time-of-day labels, not planetary claims (owner decision 2026-11-30):
 * "sunrise" and "sunset" are time references, as English "sunrise" already
 * is. Only these exact compounds are exempt; bare آفتاب stays flagged, and
 * منزلِ قمر (lunar mansion) stays flagged pending a ruling.
 */
const SUN_TIME_LABELS = ['طلوعِ آفتاب', 'غروبِ آفتاب'];
const PLANET_NAME_EXEMPTIONS = [
  ...SUN_TIME_LABELS,
  'شمس الاسرار',
  'शम्स अल-असरार',
  'शम्स अल असरार',
  'मंगल हो',
  'मंगल कामना',
  'मंगलमय',
  'शुक्र है',
  'शुक्र करें',
  'शुक्र अदा',
  'shukr hai',
];
const PLANET_EXEMPT_RE = new RegExp(`${B_START}(?:${alt(PLANET_NAME_EXEMPTIONS)})${B_END}`, 'gu');
const PLANET_RES: ReadonlyArray<[PlanetId, RegExp]> = (
  Object.entries(SCRIPT_PLANET_NAMES) as Array<[PlanetId, readonly string[]]>
).map(([p, names]) => [p, new RegExp(`${B_START}(?:${alt(names)})${B_END}`, 'u')]);

/** The first Urdu/Hindi/romanized name of a planet outside `allowed`, or null. */
export function findDisallowedScriptPlanet(
  text: string,
  allowed: ReadonlySet<string>,
): { planet: string; name: string } | null {
  const n = spaced(text).replace(PLANET_EXEMPT_RE, ' ');
  for (const [planet, re] of PLANET_RES) {
    if (allowed.has(planet)) {
      continue;
    }
    const m = re.exec(n);
    if (m) {
      return { planet, name: m[0] };
    }
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/*  Weeks, months and years (owner decision 2026-11-30, strict)               */
/* -------------------------------------------------------------------------- */
/*
 * The engine gives timing only as a day window, and the prompt forbids
 * converting it into weeks or months. So any FUTURE-facing week, month or
 * year expression is rejected, in every language, English included —
 * whether or not it would convert into the window:
 *   - a quantity + unit: "6 weeks", "a few months", "تین مہینے", "छह महीने",
 *     "do saal" (digits in any script, number words one to twelve, a / an /
 *     few / couple / several, and their Urdu / Hindi / romanized forms);
 *   - next / coming / this + unit: "next month", "اگلے مہینے", "इस साल".
 * Past references stay valid: "the last 2 months", "2 years ago", "for 3
 * months now", "پچھلے 3 سال", "دو مہینے سے", "2 مہینے پہلے", "पिछले 2 महीने",
 * "2 साल पहले", "do mahine se". Known residual: "for 2 months" with no past
 * marker reads as future and is rejected even when the seeker means the past.
 */
const DURATION_UNITS = [
  'week',
  'weeks',
  'fortnight',
  'fortnights',
  'month',
  'months',
  'year',
  'years',
  'ہفتہ',
  'ہفتے',
  'ہفتوں',
  'مہینہ',
  'مہینے',
  'مہینوں',
  'ماہ',
  'سال',
  'سالوں',
  'برس',
  'برسوں',
  'हफ़्ता',
  'हफ़्ते',
  'हफ़्तों',
  'हफ्ता',
  'हफ्ते',
  'हफ्तों',
  'सप्ताह',
  'सप्ताहों',
  'महीना',
  'महीने',
  'महीनों',
  'माह',
  'साल',
  'सालों',
  'वर्ष',
  'वर्षों',
  'बरस',
  'hafta',
  'hafte',
  'hafton',
  'mahina',
  'mahine',
  'mahino',
  'mahinon',
  'maah',
  'saal',
  'saalon',
  'baras',
  'varsh',
];

const DURATION_QUANTITIES = [
  // English
  'a',
  'an',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'few',
  'a few',
  'couple',
  'a couple',
  'couple of',
  'a couple of',
  'several',
  'half a',
  'one and a half',
  // Urdu
  'ایک',
  'دو',
  'تین',
  'چار',
  'پانچ',
  'چھ',
  'چھے',
  'سات',
  'آٹھ',
  'نو',
  'دس',
  'گیارہ',
  'بارہ',
  'چند',
  'کچھ',
  'ڈیڑھ',
  'ڈھائی',
  // Hindi
  'एक',
  'दो',
  'तीन',
  'चार',
  'पाँच',
  'पांच',
  'छह',
  'छः',
  'सात',
  'आठ',
  'नौ',
  'दस',
  'ग्यारह',
  'बारह',
  'कुछ',
  'चंद',
  'डेढ़',
  'ढाई',
  // Romanized
  'ek',
  'do',
  'teen',
  'char',
  'chaar',
  'paanch',
  'panch',
  'chhe',
  'chay',
  'saat',
  'aath',
  'nau',
  'das',
  'kuch',
  'kuchh',
  'chand',
  'dedh',
  'dhai',
];

const DURATION_RELATIVE = [
  'next',
  'coming',
  'following',
  'upcoming',
  'this',
  'the coming',
  'the next',
  'اگلے',
  'اگلا',
  'آنے والے',
  'اس',
  'اسی',
  'अगले',
  'अगला',
  'आने वाले',
  'इस',
  'इसी',
  'agle',
  'agla',
  'aane wale',
  'is',
  'isi',
];

const DURATION_PAST_BEFORE = [
  'last',
  'past',
  'previous',
  'پچھلے',
  'گزشتہ',
  'گذشتہ',
  'पिछले',
  'बीते',
  'गत',
  'pichle',
  'pichhle',
  'guzishta',
  'guzashta',
];

const DURATION_PAST_AFTER = [
  'ago',
  'back',
  'now',
  'پہلے',
  'سے',
  'पहले',
  'से',
  'pehle',
  'pahle',
  'se',
];

const DURATION_RE = new RegExp(
  `${B_START}(?:(${alt(DURATION_PAST_BEFORE)})\\s+)?` +
    `(?:\\d+(?:\\.\\d+)?|${alt([...DURATION_QUANTITIES, ...DURATION_RELATIVE])})` +
    `\\s+(?:${alt(DURATION_UNITS)})${B_END}` +
    `(?:\\s+(${alt(DURATION_PAST_AFTER)})(?=\\s|$)(?!\\s+(?:${alt(['پہلے', 'पहले', 'pehle', 'pahle'])})(?=\\s|$)))?`,
  'gu',
);

/** The first future-facing week / month / year expression, or null. */
export function findDurationClaim(text: string): string | null {
  for (const m of spaced(text).matchAll(DURATION_RE)) {
    const pastBefore = m[1];
    const pastAfter = m[2];
    if (pastBefore === undefined && pastAfter === undefined) {
      return m[0].trim();
    }
  }
  return null;
}
