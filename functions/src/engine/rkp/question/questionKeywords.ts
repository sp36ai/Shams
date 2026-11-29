/**
 * ════════════════════════════════════════════════════════════════════
 * RKP Question Classification — Multilingual Keyword Matrix
 * ════════════════════════════════════════════════════════════════════
 *
 * Source of truth: docs/RKP_RULES_FROM_SARFARAZ.md §2
 * Provided by: Astro Sarfaraz.
 *
 * Detection rule (per owner spec):
 *   - Normalize the question text (lowercase, trim, collapse whitespace).
 *   - For each QuestionType in declaration order, test if ANY of its
 *     keywords appears as a substring in the normalized question.
 *   - First match wins. If none match, fall back to 'general'.
 *
 * Languages: English (en) / Urdu (ur) / Hindi (hi).
 * Keywords are intentionally permissive; false-positive into 'general'
 * is preferred over silent misclassification.
 *
 * ════════════════════════════════════════════════════════════════════
 */

import type { QuestionType } from './houseMatrix';

export const QUESTION_KEYWORDS: Readonly<Record<QuestionType, readonly string[]>> = Object.freeze({
  career: [
    // EN
    'job',
    'career',
    'work',
    'profession',
    'interview',
    'promotion',
    'employ',
    'hired',
    'salary',
    'office',
    'boss',
    // Inflected forms of the keywords above (2026-10-14). Matching is whole-
    // word, so "married" never matched 'marry' and the question fell to
    // 'general' (1st Ghar). No new vocabulary — only forms of existing words.
    'jobs',
    'interviews',
    'interviewed',
    'promoted',
    // UR
    'نوکری',
    'کام',
    'ملازمت',
    'تنخواہ',
    'ترقی',
    // HI
    'नौकरी',
    'काम',
    'पेशा',
    'वेतन',
    'पदोन्नति',
  ],
  marriage: [
    // EN
    'marry',
    'marriage',
    'wedding',
    'husband',
    'wife',
    'partner',
    'relationship',
    'love',
    'propose',
    'nikah',
    'engaged',
    'spouse',
    // Inflected forms of the keywords above (2026-10-14). Matching is whole-
    // word, so "married" never matched 'marry' and the question fell to
    // 'general' (1st Ghar). No new vocabulary — only forms of existing words.
    'married',
    'marries',
    'marrying',
    'weddings',
    'proposed',
    'proposing',
    // Owner decision 2026-10-14.
    'girlfriend',
    'ex',
    // UR
    'شادی',
    'رشتہ',
    'نکاح',
    'منگنی',
    'شوہر',
    'بیوی',
    // HI
    'विवाह',
    'शादी',
    'जीवनसाथी',
    'पति',
    'पत्नी',
    'सगाई',
  ],
  finance: [
    // EN
    'money',
    'finance',
    'loan',
    'debt',
    'invest',
    'profit',
    'loss',
    'income',
    'wealth',
    'pay',
    'cash',
    // Inflected forms of the keywords above (2026-10-14). Matching is whole-
    // word, so "married" never matched 'marry' and the question fell to
    // 'general' (1st Ghar). No new vocabulary — only forms of existing words.
    'loans',
    'debts',
    'investing',
    'invested',
    'profits',
    'paid',
    // Money lent or owed (owner decision 2026-10-08: lending questions about
    // money are finance; about an object, lostitem — both judge the 2nd Ghar).
    'owe',
    'owes',
    'owed',
    'repay',
    'repaid',
    // Romanised Urdu/Hindi for credit (owner decision 2026-10-08: finance).
    // Not 'udhar', which is also "there" (اُدھر / उधर).
    'udhaar',
    // UR
    'پیسہ',
    'پیسے',
    'قرض',
    'ادھار',
    'دولت',
    'سرمایہ',
    'منافع',
    // HI
    'पैसा',
    'धन',
    'कर्ज',
    'उधार',
    'निवेश',
    'लाभ',
    'हानि',
  ],
  health: [
    // EN
    'health',
    'ill',
    'illness',
    'disease',
    'recover',
    'sick',
    'hospital',
    'medicine',
    'treatment',
    'surgery',
    'pain',
    'fever',
    // UR
    'صحت',
    'بیماری',
    'علاج',
    'دوا',
    'اسپتال',
    'درد',
    // HI
    'स्वास्थ्य',
    'बीमारी',
    'इलाज',
    'दवा',
    'अस्पताल',
    'दर्द',
  ],
  property: [
    // EN
    'house',
    'property',
    'land',
    'flat',
    'plot',
    'home',
    'apartment',
    'real estate',
    // UR
    'مکان',
    'زمین',
    'گھر',
    'فلیٹ',
    'جائیداد',
    // HI
    'जायदाद',
    'घर',
    'जमीन',
    'मकान',
    'फ्लैट',
    'संपत्ति',
  ],
  travel: [
    // EN
    'travel',
    'journey',
    'trip',
    'visa',
    'abroad',
    'foreign',
    'flight',
    'migrate',
    'immigration',
    'relocate',
    // Inflected forms of the keywords above (2026-10-14). Matching is whole-
    // word, so "married" never matched 'marry' and the question fell to
    // 'general' (1st Ghar). No new vocabulary — only forms of existing words.
    'travelling',
    'traveling',
    'travelled',
    'traveled',
    'trips',
    'flights',
    'visas',
    // UR
    'سفر',
    'ویزہ',
    'بیرون',
    'بیرونِ ملک',
    'ہجرت',
    // HI
    'यात्रा',
    'वीजा',
    'विदेश',
    'प्रवास',
    'उड़ान',
  ],
  legal: [
    // EN
    'court',
    'case',
    'lawsuit',
    'legal',
    'judge',
    'dispute',
    'lawyer',
    'litigation',
    'verdict',
    // UR
    'عدالت',
    'مقدمہ',
    'وکیل',
    'فیصلہ',
    'تنازعہ',
    // HI
    'न्यायालय',
    'मुकदमा',
    'वकील',
    'विवाद',
    'न्याय',
  ],
  education: [
    // EN
    'study',
    'exam',
    'result',
    'degree',
    'admission',
    'university',
    'school',
    'pass',
    'fail',
    'college',
    'scholarship',
    // Inflected forms of the keywords above (2026-10-14). Matching is whole-
    // word, so "married" never matched 'marry' and the question fell to
    // 'general' (1st Ghar). No new vocabulary — only forms of existing words.
    'exams',
    'degrees',
    'universities',
    'colleges',
    'scholarships',
    // UR
    'تعلیم',
    'امتحان',
    'کالج',
    'یونیورسٹی',
    'ڈگری',
    'داخلہ',
    // HI
    'शिक्षा',
    'परीक्षा',
    'कॉलेज',
    'विश्वविद्यालय',
    'डिग्री',
    'दाखिला',
  ],
  business: [
    // EN
    'business',
    'venture',
    'startup',
    'company',
    'partnership',
    'trade',
    'enterprise',
    'app',
    'apps',
    // Owner decision 2026-10-14.
    'shop',
    'shops',
    'sales',
    'contract',
    'contracts',
    // UR
    'کاروبار',
    'تجارت',
    'کمپنی',
    'شراکت',
    'ایپ',
    // HI
    'व्यापार',
    'कारोबार',
    'कंपनी',
    'साझेदारी',
    'उद्यम',
    'ऐप',
  ],
  children: [
    // EN
    'child',
    'children',
    'baby',
    'pregnant',
    'birth',
    'son',
    'daughter',
    'conceive',
    'pregnancy',
    'kid',
    // Inflected forms of the keywords above (2026-10-14). Matching is whole-
    // word, so "married" never matched 'marry' and the question fell to
    // 'general' (1st Ghar). No new vocabulary — only forms of existing words.
    'kids',
    'babies',
    'sons',
    'daughters',
    // UR
    'بچہ',
    'اولاد',
    'حمل',
    'بیٹا',
    'بیٹی',
    // HI
    'बच्चा',
    'संतान',
    'गर्भ',
    'बेटा',
    'बेटी',
  ],
  lostitem: [
    // EN
    'lost',
    'missing',
    'find',
    'where',
    'search',
    'stolen',
    'misplaced',
    // An object lent, borrowed or held by someone else (owner decision
    // 2026-10-08, see finance above). Money words are matched by finance
    // first, so "the money I lent" never reaches these.
    'lend',
    'lent',
    'borrow',
    'borrowed',
    'give back',
    'gave back',
    'give me back',
    'give my',
    'return my',
    'returned my',
    // UR
    'گم',
    'کھو',
    'چوری',
    'گمشدہ',
    'واپس دے',
    'واپس کرے',
    'واپس کریں',
    // HI
    'खोया',
    'गुम',
    'चोरी',
    'गायब',
    'खोई',
    'वापस देगा',
    'वापस देगी',
    'वापस करेगा',
    'वापस करेगी',
  ],
  enemies: [
    // EN
    'enemy',
    'rival',
    'competitor',
    'fight',
    'conflict',
    'opponent',
    // UR
    'دشمن',
    'مخالف',
    'حریف',
    'لڑائی',
    // HI
    'शत्रु',
    'दुश्मन',
    'विरोधी',
    'झगड़ा',
  ],
  spiritual: [
    // EN
    'spiritual',
    'meditation',
    'prayer',
    'god',
    'moksha',
    'pilgrimage',
    'enlightenment',
    'devotion',
    // UR
    'روحانی',
    'عبادت',
    'ذکر',
    'حج',
    'زیارت',
    // HI
    'आध्यात्मिक',
    'ध्यान',
    'पूजा',
    'मोक्ष',
    'तीर्थ',
  ],
  general: [],
}) as Readonly<Record<QuestionType, readonly string[]>>;

/**
 * Normalize a free-text question for keyword matching.
 * Lowercases, trims, collapses whitespace. Preserves Unicode (Urdu/Hindi).
 */
export function normalizeQuestion(text: string): string {
  return text.toLocaleLowerCase().trim().replace(/\s+/g, ' ');
}

/**
 * Classify a free-text question into a QuestionType per the owner-provided
 * keyword matrix. First-substring-match wins; falls back to 'general' on no
 * hit. Iteration order matches `Object.keys(QUESTION_KEYWORDS)`, which in
 * JS preserves insertion order of the frozen literal above.
 *
 * Determinism contract: for a given input string, the output is fixed.
 * No randomness, no locale-dependent collation beyond `toLocaleLowerCase`.
 *
 * Caller: functions/src/functions/askWatchOracle.ts (Watch-RKP judgment).
 * Moved from kp/rules/ on 2026-11-29; matching logic unchanged.
 */
export function classifyQuestion(text: string): QuestionType {
  const normalized = normalizeQuestion(text);
  if (normalized.length === 0) {
    return 'general';
  }

  const types = Object.keys(QUESTION_KEYWORDS) as QuestionType[];
  for (const type of types) {
    if (type === 'general') {
      continue;
    } // catch-all, evaluated last by skip
    const keywords = QUESTION_KEYWORDS[type];
    for (const kw of keywords) {
      const lowerKw = kw.toLocaleLowerCase();
      // Match whole words/phrases using Unicode-aware boundaries.
      // This prevents "work" from matching in "artwork".
      const regex = new RegExp(`(?<=^|[^\\p{L}\\p{N}])${lowerKw}(?=[^\\p{L}\\p{N}]|$)`, 'u');
      if (regex.test(normalized)) {
        return type;
      }
    }
  }
  return 'general';
}
