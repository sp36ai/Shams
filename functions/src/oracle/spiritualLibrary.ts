/**
 * spiritualLibrary.ts — the owner-supplied spiritual guidance dataset.
 * --------------------------------------------------------------------------
 * Text is copied exactly as the owner supplied it (3 Dec 2026, "Verified
 * Spiritual Guidance Library", Saheeh International for the Qur'an, Muhsin
 * Khan for Sahih al-Bukhari). Nothing here is generated, paraphrased or
 * edited by the app or the model.
 *
 * EVERY ENTRY SHIPS `verified: false`. The owner's own note says this is a
 * sourced starter list, not a completed authentication audit, and asks for a
 * text-level review against the chosen Qur'an edition and hadith source before
 * production. selectGuidance() serves only `verified: true` entries, so until
 * the owner flips an entry after review, nothing from this list reaches a
 * reader. validateEntry() refuses a `verified: true` entry that lacks a
 * completed review.
 *
 * The verdict mapping is editorial. It is not a claim that scripture prescribes
 * a verse for a verdict, and the app must never say a verse or Dua guarantees
 * an outcome.
 */

import type { QuestionType } from '../engine/kp/rules/houseMatrix';
import type { SpecVerdict } from './verdictLabel';

export type ProblemGroup = 'career' | 'business' | 'marriage' | 'financial' | 'legal' | 'personal';

export interface LibraryEntry {
  readonly id: string;
  /** 'verse' fills the reading's verse slot; 'dua' fills its Dua slot. */
  readonly kind: 'verse' | 'dua';
  readonly arabic: string;
  readonly translation: string;
  readonly translatorOrEdition: string;
  readonly source: { readonly collection: string; readonly reference: string };
  readonly suitableProblemGroups: readonly ProblemGroup[];
  readonly suitableVerdicts: readonly SpecVerdict[];
  readonly guidanceNote: string;
  /** True only after the owner's text-level review of this entry. */
  readonly verified: boolean;
  /** Name and date of the review, required when verified is true. */
  readonly reviewedBy?: string;
}

const SAHEEH = 'Saheeh International';
const QURAN = 'Qur’ān';
const ALL_VERDICTS: readonly SpecVerdict[] = ['YES', 'DELAYED_YES', 'MIXED', 'NO'];

export const LIBRARY_ENTRIES: readonly LibraryEntry[] = Object.freeze([
  {
    id: 'Q-01',
    kind: 'verse',
    arabic: 'رَبِّ إِنِّي لِمَا أَنزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ',
    translation: '“My Lord, indeed I am, for whatever good You would send down to me, in need.”',
    translatorOrEdition: SAHEEH,
    source: { collection: QURAN, reference: 'Qur’ān 28:24, Surah Al-Qasas (Dua of Musa)' },
    suitableProblemGroups: ['career', 'business', 'financial'],
    suitableVerdicts: ALL_VERDICTS,
    guidanceNote:
      'A Qur’ānic supplication expressing need before Allah. It is not a promise of employment or financial success.',
    verified: false,
  },
  {
    id: 'Q-02',
    kind: 'verse',
    arabic:
      'رَبِّ اشْرَحْ لِي صَدْرِي ۝ وَيَسِّرْ لِي أَمْرِي ۝ وَاحْلُلْ عُقْدَةً مِنْ لِسَانِي ۝ يَفْقَهُوا قَوْلِي',
    translation:
      '“My Lord, expand for me my breast [with assurance] And ease for me my task And untie the knot from my tongue That they may understand my speech.”',
    translatorOrEdition: SAHEEH,
    source: { collection: QURAN, reference: 'Qur’ān 20:25–28, Surah Ta-Ha (Dua of Musa)' },
    suitableProblemGroups: ['career', 'marriage'],
    suitableVerdicts: ALL_VERDICTS,
    guidanceNote: 'A supplication for confidence and clarity in a difficult task or conversation.',
    verified: false,
  },
  {
    id: 'Q-03',
    kind: 'verse',
    arabic: 'لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
    translation:
      '“There is no deity except You; exalted are You. Indeed, I have been of the wrongdoers.”',
    translatorOrEdition: SAHEEH,
    source: {
      collection: QURAN,
      reference: 'Qur’ān 21:87, Surah Al-Anbiya (Supplication of Yunus)',
    },
    suitableProblemGroups: ['marriage', 'personal'],
    suitableVerdicts: ALL_VERDICTS,
    guidanceNote:
      'For reflection and seeking relief. Never call it a guaranteed unlocking Dua or promise a result after a fixed number of recitations.',
    verified: false,
  },
  {
    id: 'Q-04',
    kind: 'dua',
    arabic:
      'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْجُبْنِ وَالْبُخْلِ، وَضَلَعِ الدَّيْنِ، وَغَلَبَةِ الرِّجَالِ',
    translation:
      '“O Allah! I seek refuge with You from worry and grief, from incapacity and laziness, from cowardice and miserliness, from being heavily in debt and from being overpowered by (other) men.”',
    translatorOrEdition: 'Muhsin Khan, Sahih al-Bukhari English translation',
    source: {
      collection: 'Sahih al-Bukhari',
      reference: 'Sahih al-Bukhari 6369 (Book of Invocations, Book 80, Hadith 66)',
    },
    suitableProblemGroups: ['business', 'financial', 'personal'],
    suitableVerdicts: ALL_VERDICTS,
    guidanceNote: 'A supplication for refuge from worry, debt and overwhelming circumstances.',
    verified: false,
  },
  {
    id: 'Q-05',
    kind: 'verse',
    arabic: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ',
    translation: '“Sufficient for us is Allah, and [He is] the best Disposer of affairs.”',
    translatorOrEdition: SAHEEH,
    source: { collection: QURAN, reference: 'Qur’ān 3:173, Surah Aal-Imran' },
    suitableProblemGroups: ['business', 'financial', 'legal', 'personal'],
    suitableVerdicts: ALL_VERDICTS,
    guidanceNote: 'An expression of trust in Allah and a source of reassurance.',
    verified: false,
  },
  {
    id: 'Q-06',
    kind: 'verse',
    arabic: 'وَأُفَوِّضُ أَمْرِي إِلَى اللَّهِ ۚ إِنَّ اللَّهَ بَصِيرٌ بِالْعِبَادِ',
    translation: '“And I entrust my affair to Allah. Indeed, Allah is Seeing of [His] servants.”',
    translatorOrEdition: SAHEEH,
    source: { collection: QURAN, reference: 'Qur’ān 40:44, Surah Ghafir' },
    suitableProblemGroups: ['legal'],
    suitableVerdicts: ALL_VERDICTS,
    guidanceNote: 'Entrusting one’s affair to Allah after taking practical action.',
    verified: false,
  },
  {
    id: 'Q-07',
    kind: 'verse',
    arabic:
      'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا',
    translation:
      '“Our Lord, grant us from among our wives and offspring comfort to our eyes and make us an example for the righteous.”',
    translatorOrEdition: SAHEEH,
    source: { collection: QURAN, reference: 'Qur’ān 25:74, Surah Al-Furqan' },
    suitableProblemGroups: ['marriage'],
    suitableVerdicts: ALL_VERDICTS,
    guidanceNote:
      'A spiritual reflection on marriage and family. It is not a prediction that a specific person will marry the reader.',
    verified: false,
  },
  {
    id: 'Q-08',
    kind: 'verse',
    arabic:
      'إِنَّ اللَّهَ يَأْمُرُكُمْ أَنْ تُؤَدُّوا الْأَمَانَاتِ إِلَىٰ أَهْلِهَا وَإِذَا حَكَمْتُمْ بَيْنَ النَّاسِ أَنْ تَحْكُمُوا بِالْعَدْلِ ۚ إِنَّ اللَّهَ نِعِمَّا يَعِظُكُمْ بِهِ ۗ إِنَّ اللَّهَ كَانَ سَمِيعًا بَصِيرًا',
    translation:
      '“Indeed, Allah commands you to render trusts to whom they are due and when you judge between people to judge with justice. Excellent is that which Allah instructs you. Indeed, Allah is ever Hearing and Seeing.”',
    translatorOrEdition: SAHEEH,
    source: { collection: QURAN, reference: 'Qur’ān 4:58, Surah An-Nisa' },
    suitableProblemGroups: ['legal'],
    suitableVerdicts: ALL_VERDICTS,
    guidanceNote: 'Qur’ānic guidance on justice in judgment. It does not promise a ruling.',
    verified: false,
  },
  {
    id: 'Q-09',
    kind: 'verse',
    arabic:
      'يَا أَيُّهَا الَّذِينَ آمَنُوا كُونُوا قَوَّامِينَ لِلَّهِ شُهَدَاءَ بِالْقِسْطِ ۖ وَلَا يَجْرِمَنَّكُمْ شَنَآنُ قَوْمٍ عَلَىٰ أَلَّا تَعْدِلُوا ۚ اعْدِلُوا هُوَ أَقْرَبُ لِلتَّقْوَىٰ ۖ وَاتَّقُوا اللَّهَ ۚ إِنَّ اللَّهَ خَبِيرٌ بِمَا تَعْمَلُونَ',
    translation:
      '“O you who have believed, be persistently standing firm for Allah, witnesses in justice, and do not let the hatred of a people prevent you from being just. Be just; that is nearer to righteousness. And fear Allah; indeed, Allah is Acquainted with what you do.”',
    translatorOrEdition: SAHEEH,
    source: { collection: QURAN, reference: 'Qur’ān 5:8, Surah Al-Ma’idah' },
    suitableProblemGroups: ['legal'],
    suitableVerdicts: ALL_VERDICTS,
    guidanceNote: 'Qur’ānic guidance on justice without prejudice. It does not promise a ruling.',
    verified: false,
  },
]);

/** Verdict to ordered entry ids, per problem group. Editorial, from the owner's table. */
export const VERDICT_GUIDANCE_MAP: Readonly<
  Record<ProblemGroup, Readonly<Record<SpecVerdict, readonly string[]>>>
> = Object.freeze({
  career: { YES: ['Q-01'], DELAYED_YES: ['Q-01', 'Q-02'], MIXED: ['Q-02'], NO: ['Q-02'] },
  business: { YES: ['Q-01'], DELAYED_YES: ['Q-01', 'Q-05'], MIXED: ['Q-04'], NO: ['Q-04'] },
  marriage: { YES: ['Q-07'], DELAYED_YES: ['Q-02', 'Q-07'], MIXED: ['Q-03', 'Q-07'], NO: ['Q-03'] },
  financial: { YES: ['Q-01'], DELAYED_YES: ['Q-04'], MIXED: ['Q-04', 'Q-05'], NO: ['Q-04'] },
  legal: {
    YES: ['Q-08', 'Q-09'],
    DELAYED_YES: ['Q-06', 'Q-08'],
    MIXED: ['Q-06', 'Q-09'],
    NO: ['Q-06'],
  },
  personal: { YES: ['Q-05'], DELAYED_YES: ['Q-03'], MIXED: ['Q-03', 'Q-04'], NO: ['Q-03'] },
});

/**
 * Engine question type to the owner's problem groups. The owner's table has six
 * groups; the types not named in it (health, travel, education and so on) fall
 * under "personal hardship". That fallback is my assumption, to be confirmed.
 */
export const PROBLEM_GROUP_BY_QUESTION_TYPE: Readonly<Record<QuestionType, ProblemGroup>> =
  Object.freeze({
    career: 'career',
    business: 'business',
    marriage: 'marriage',
    finance: 'financial',
    legal: 'legal',
    property: 'personal',
    health: 'personal',
    travel: 'personal',
    education: 'personal',
    children: 'personal',
    lostitem: 'personal',
    enemies: 'personal',
    spiritual: 'personal',
    general: 'personal',
  });

/** Problems with an entry; empty when it is sound. */
export function validateEntry(entry: LibraryEntry): string[] {
  const problems: string[] = [];
  if (entry.arabic.trim() === '') {
    problems.push('arabic missing');
  }
  if (entry.translation.trim() === '') {
    problems.push('translation missing');
  }
  if (entry.translatorOrEdition.trim() === '') {
    problems.push('translator or edition missing');
  }
  if (entry.source.collection.trim() === '' || entry.source.reference.trim() === '') {
    problems.push('source missing');
  }
  if (entry.suitableProblemGroups.length === 0 || entry.suitableVerdicts.length === 0) {
    problems.push('suitability missing');
  }
  if (entry.verified && (entry.reviewedBy === undefined || entry.reviewedBy.trim() === '')) {
    problems.push('verified without a completed review');
  }
  return problems;
}
