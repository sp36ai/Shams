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
