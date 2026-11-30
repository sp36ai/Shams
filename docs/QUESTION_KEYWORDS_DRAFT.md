# Question keywords — draft additions (Item 3 C)

**Status: DRAFT for Astro Sarfaraz's review. Not active.** None of these words is in
`src/astrology/rkp/question/questionKeywords.ts`. Every addition changes the category,
and so the houses judged, for the questions it catches. Approve, strike or amend
each word below. Words marked ⛔ cannot be added without a decision on the frozen
regression fixture (see "Fixture conflict").

Already implemented in #215 (owner decision 2026-11-30): "work"/کام/काम used as a verb
idiom yields to the subject the question names, the narrower version of rule A. As a noun it stays career.

Matching rules stay as they are: whole-word, case-insensitive, categories checked
in the existing order (career, marriage, finance, health, property, travel, legal,
education, business, children, lostitem, enemies, spiritual), first match wins,
otherwise `general`. New words are appended to their category; no category moves.

## Proposed words

| Category | English | Romanized Urdu/Hindi | Urdu | Hindi |
| --- | --- | --- | --- | --- |
| career | employment, employer, workplace, resign, resignation, appraisal, hike | naukri, nokri, naukari, tankhwah, tankhwa | — | नौकरियां |
| marriage | boyfriend, fiance, fiancé, fiancee, soulmate, proposal, breakup, break up | shaadi, shadi, nikaah, rishta, rishtay, rishte, mangni, mangetar, shohar, biwi, pati, patni, pyar, pyaar, mohabbat, ishq | محبت, عشق, منگیتر | प्यार, प्रेम, मंगेतर, रिश्ता |
| finance | lottery, investment, investments, crypto, bitcoin, stock, stocks, shares, trading, savings, bonus | paisa, paise, paisay, qarz, karz, karza, karzaa, daulat | لاٹری | लॉटरी, शेयर |
| health | get well, cancer, operation, covid, diabetes, therapy, healing, heal | sehat, sehet, bimari, beemari, ilaj, ilaaj, tabiyat, tabiyet, tabiat, dawa, dawai | طبیعت, بیمار, شفا | तबीयत, तबियत, बीमार |
| property | rent, tenant, landlord, villa, bungalow | makaan, makan, zameen, zamin, jaidad, jaydad | کرایہ, پلاٹ | प्लॉट, किराया |
| travel | green card, immigrate, emigrate, settle abroad, work permit, passport, overseas | videsh, bidesh, safar, yatra | ویزا, پاسپورٹ | वीज़ा, पासपोर्ट |
| legal | bail, police, fir, arrest, sue, settlement | adalat, muqadma, mukadma, muqadmah, kachehri, zamanat, jamanat, wakeel, vakil | ضمانت, پولیس | जमानत, पुलिस, अदालत |
| education | ielts, toefl, gre, gmat, neet, jee, upsc, test, entrance, graduation, viva | imtihan, imtehan, pariksha, padhai, parhai, dakhla, dakhila | نتیجہ | रिजल्ट, एडमिशन |
| business | client, clients, customer, customers, deal, franchise, investor, funding | karobar, kaarobar, dhanda, dhandha, vyapar, vyapaar, dukaan, dukan, tijarat | دکان | दुकान, धंधा |
| children | ivf, fertility, infertility, conception | aulad, aulaad, bacha, bachcha, santan, hamal | — | — |
| lostitem | lose, losing, misplace, thief, theft, robbed | gumshuda, kho gaya, kho gayi, khoya, chori | گمشدہ | — |
| enemies | jealous, black magic, evil eye, ~~harm~~ ⛔, ~~harming~~ ⛔, ~~enemies~~ ⛔ | dushman, mukhalif, larai, jhagda, jhagra | جادو, نظر | जादू, नज़र |
| spiritual | faith, blessing, blessings, allah | ibadat, zikr, namaz, dua, duaa, umrah, hajj, wazifa, wazeefa | دعا, نماز, عمرہ, وظیفہ | भक्ति, प्रार्थना |

## Measured effect (simulation, 2026-11-30)

With every word above added (including the ⛔ ones):

- **The 46 questions used across the existing classifier and oracle tests:** 0 change.
- **38 romanized and missing-vocabulary questions:** 34 move from `general` (the 1st Ghar) to a
  specific category. Examples: "Kya meri shaadi hogi?" → marriage, "Kya mujhe naukri milegi?" → career,
  "Kya mera karobar chalega?" → business, "Meri sehat kab theek hogi?" → health,
  "Will I win the lottery?" → finance, "Will my bail be granted?" → legal,
  "کیا مجھے ویزا ملے گا؟" → travel, "क्या मुझे वीज़ा मिलेगा?" → travel.
- **The 16 fixture questions:** 1 changes. See below.

## Fixture conflict (needs a decision)

The 768-case regression fixture includes "Will my enemies stop harming me?". Today it
classifies as **general**, not enemies, because the list has `enemy` but not
`enemies`. Its frozen verdicts were captured on the 1st Ghar. Adding `enemies`,
`harm` or `harming` moves it to enemies (6th Ghar) and changes those frozen verdicts.
Adding them needs an explicit owner decision to update the fixture, which is currently
not authorised.

**Owner decision 2026-11-30: do not add `enemies`, `harm` or `harming` yet.** The fixture
question stays `general`, and the frozen verdicts stay as captured.

## Points for review

- **Romanized words with a second meaning:** `pati` is husband, `dua` is prayer and may
  appear in passing, and `chori` and `khoya` both appear. Common words left out
  deliberately: `kaam` (as ambiguous as "work"), `ghar` (home/family as well as
  property), `bahar` ("outside", also "spring"), `beta` ("son", also "dear"),
  `case`, `pr` and `css` (too ambiguous).
- **IELTS/TOEFL:** education (the exam) or travel (the purpose)? Drafted as education.
- **Rent deposit back:** drafted to property via `rent`; could be finance or lostitem.
- **"test":** drafted to education; "medical test" would then be education, not health.
- **Black magic / evil eye (`جادو`, `نظر`, `जादू`, `नज़र`):** drafted to enemies. Spiritual?
- **Country names (Canada, Dubai, USA…):** not drafted. Should a named country imply travel?

## Separate proposal: Hindi nukta normalization

`वीज़ा` (with nukta, U+093C) and `वीजा` (without) are different strings, so a user who
types the nukta never matches `वीजा`. The same applies to `ज़/ज`, `फ़/फ` and `ड़/ड`.
Proposal: remove U+093C from both the question and the keywords before matching. This
is a normalization rule, not vocabulary, so it is listed separately for approval.

## Not in scope (Rulebook / D)

These are methodology, left for the Rulebook:

- **Questions about another person:** "Will my wife recover?", "Will my husband get a
  job?", "Kya mere pati ki tabiyat theek hogi?" (would go to marriage via `pati`). Should
  they be judged from derived houses?
- **Divorce:** marriage, legal, or its own category.
- **ध्यान:** meditation (spiritual) or attention ("ध्यान रखना").
