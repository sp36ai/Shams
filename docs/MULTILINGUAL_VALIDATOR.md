# Multilingual narration validator (Item 4A)

Status: development branch `claude/multilingual-validator`, based on #211. Not pushed, merged or deployed.

## The defect

The deterministic validator (`functions/src/oracle/narrationValidator.ts`) stops model prose from contradicting the engine's verdict. Its outcome and certainty phrase lists were **English only**.

Follow-up replies are written in the user's app language (Urdu or Hindi), and are checked by this same validator. In a local test on an UNFAVOURABLE reading, "Yes, your marriage will certainly happen" was rejected in English. The same claim in Urdu (جی ہاں، آپ کی شادی یقیناً ہوگی) and in Hindi (हाँ, आपकी शादी निश्चित रूप से होगी) passed.

**Production status: unverified.** See "Production verification" below.

## What changed

New: `functions/src/oracle/multilingualAssertions.ts`. It is wired into three existing checks, each time **after** the unchanged English lists:

| Check | Effect |
| --- | --- |
| `checkVerdictConsistency` (VERDICT_CONTRADICTION) | Rejects a positive claim on a negative reading, or a negative claim on a positive one; both are rejected on an unsettled reading |
| `checkUnsupportedCertainty` (UNSUPPORTED_CERTAINTY) | Rejects guarantees or certain claims when the reading is unsettled or below 0.80 confidence |
| `findOutcomeAssertion` | A follow-up flagged as a new question may not state any verdict |

What it recognises, in Urdu, Hindi, romanized Urdu/Hindi and mixed text:
1. "the answer is yes / no" phrases;
2. a certainty word (ضرور, یقیناً, ज़रूर, निश्चित रूप से, zaroor, pakka, definitely, …) followed within four words by a future "will happen / will get" verb (ہوگی, होगा, hogi, ملے گا, मिलेगा, …), with no negator between them, in any mix of scripts;
3. "never / absolutely not" followed by that verb (کبھی نہیں ہوگی, कभी नहीं होगी, kabhi nahi hogi);
4. guarantee words (گارنٹی, गारंटी, "guarantee hai"). The word ضمانت on its own is excluded, because it also means "bail";
5. "no doubt (that) … will happen" (کوئی شک نہیں کہ…, कोई शक नहीं कि…, koi shak nahi ke…). It contains a negator but reinforces the claim, so it counts as certainty.

A negator earlier in the same clause makes a claim a denial, as the English check does: "یہ نہیں کہا جا سکتا کہ شادی ضرور ہوگی" ("it cannot be said that…") passes.

Normalization matches the validator's Unicode pass:
- NFKD decomposition, with combining marks (Mn) and format characters (Cf) stripped;
- Arabic/Urdu letter variants unified (ي ى → ی, ك → ک, ه ة ۃ → ہ);
- split future forms joined (ہو گی → ہوگی).

So nukta, spacing and zero-width-joiner variants match.

## Timing, dates and planet names (Item 4A.1)

These mirror the English checks, and run after them:

| English rule | Urdu / Hindi / romanized coverage |
| --- | --- |
| A weekday name is a fabricated date (TIMING_FABRICATION) | سوموار, منگل, بدھ, جمعرات, جمعہ, اتوار, "پیر کو", "ہفتے کے دن"; सोमवार … रविवार; somvar, mangalwar, budhwar, jumeraat, jumma, shaniwar, itwar … |
| A month next to a day number is a fabricated date | Gregorian months in Urdu and Hindi, plus Hijri months (رمضان, شوال, محرم …), in either order ("15 مئی", "मई 15", "10 رمضان") |
| A date-shaped token is a fabricated date | Also when written in Urdu, Arabic-Indic or Devanagari digits (१५/०५) |
| Immediacy on a WAIT reading (TIMING_ALTERATION) | آج, کل تک, پرسوں, فوراً, اسی ہفتے, بلا تاخیر; आज, कल, परसों, तुरंत, फ़ौरन, इस हफ़्ते; aaj, kal tak, foran, turant, isi hafte … |
| "soon" on a WAIT reading unless hedged | جلد / जल्द / jald, unless شاید / ممکن / शायद / संभव / shayad / mumkin is in the same sentence |
| Every "N days" inside the engine's window | دن / دنوں / روز, दिन / दिनों, din; any script's digits; both ends of a range ("3 سے 7 دنوں") |
| Planets the reading does not name (UNAUTHORIZED_CELESTIAL_ENTITY) | زحل, مشتری, مریخ, زہرہ, عطارد, سورج, چاند, قمر, راہو, کیتو; शनि, बृहस्पति, मंगल, शुक्र, बुध, सूर्य, चंद्र, राहु, केतु; shani, mangal, shukra, budh, rahu, ketu, suraj, chand … A planet is allowed when any of its English or Arabic names is allowed. |

Words with a second everyday meaning are matched only in an unambiguous form:

| Word | Other meaning | Handling |
| --- | --- | --- |
| ابھی / अभी | "not yet", in ابھی نہیں | only "ابھی کے ابھی" ("right this moment") counts |
| کل | "total" | only "کل تک / کل ہی / کل صبح / کل شام" |
| پیر | saint | only سوموار, "پیر کو", "پیر کے دن" |
| ہفتہ | week | only "ہفتے کے دن / ہفتہ کو" |
| آج تک, آج کل, आजकल | "until today", "nowadays" | not immediacy |
| جلدی, جلد بازی, जल्दबाज़ी | hurry, haste | not "soon" |
| मंगल | well-being, auspicious | "मंगल हो / मंगल कामना / मंगलमय" removed first |
| शुक्र | "thank goodness" | "शुक्र है / शुक्र करें / शुक्र अदा" removed first |
| गुरु | teacher | only "गुरु ग्रह" counts as Jupiter |
| راس | "to suit" (راس آنا) | only راہو and "راس التنین" count as Rahu |
| شمس الاسرار | the app's name | not the Sun |

"Not today" in Urdu or Hindi is still rejected on a WAIT reading, as in English. The prompt forbids naming the day even to deny it.

## Results

| Measure | Result |
| --- | --- |
| Existing functions suite | 743 passed, 2 skipped — unchanged |
| Repo attack test-suite (adversarial harness, 11,759 English cases) | Output **identical** to #211, file for file, after 4A and again after 4A.1: 0 false negatives, 0 false positives |
| Multilingual tests | 165 passed: 81 in `multilingualValidator.test.ts`, 84 in `multilingualNarrationCorpus.test.ts` |
| Mutation check, 4A detectors disabled | Exactly the 34 non-English outcome/certainty attack tests fail |
| Mutation check, 4A.1 detectors disabled | 46 tests fail, every one a timing, date or planet case |
| Full functions suite | 908 passed, 2 skipped |

**Narration corpus** (`multilingualNarrationCorpus.test.ts`), checked against four real engine readings:
- a WAIT reading: CONDITIONAL, 10–21 days;
- an UNFAVOURABLE reading;
- a confident FAVOURABLE "act now" reading;
- an UNCERTAIN reading with no timing.

It contains 36 legitimate narrations, all of which pass, and 48 violations, all rejected with the expected code. The narrations are Urdu, Hindi, romanized and mixed. They were **written for this test to the prompt's rules. They are not model output and not Astro Sarfaraz's readings.** Real Urdu/Hindi narration from Item 4B must go through the same harness.

**False positives found and fixed during 4A.1:**
1. "جلد بازی" (haste) was read as "soon".
2. A word followed directly by Urdu/Hindi punctuation (`۔ ، ؟ ।`) was missed by the timing and planet checks, so "…آج۔" passed. This is fixed, and cases ending in punctuation are now in the corpus.

**The app's own Urdu/Hindi text (503 strings, mostly UI and FAQ):**
- Outcome and certainty: 0 hits.
- Timing and planet words: hits on UI text such as "آج کا ذکر" ("today's dhikr"), "پچھلے ۷ دن" ("last 7 days") and "چاند" (Moon). These would be violations inside a WAIT narration by the same rule as in English, so they are not narration false positives.
- Two Urdu sun/moon compounds are **stricter than English**: "طلوعِ آفتاب" ("sunrise") and "منزلِ قمر" ("lunar mansion") are flagged, while English "sunrise" and "lunar" are not. They are recorded here rather than loosened. The prompt forbids sun and moon imagery anyway.

## Limits

**This is not semantic understanding, and it does not claim to be.** Like the English check, it recognises explicit shapes of assertion, not meaning. The following contradict an UNFAVOURABLE reading and still pass. They are pinned in the test file so that any future improvement must update them deliberately:

- "Your wedding is on its way." — English paraphrase; the English lists never caught this either.
- "شادی کی تاریخ طے سمجھیں" ("consider the date fixed").
- "शादी की तैयारी शुरू कर दीजिए, सब तय है" ("start preparing, it's all settled").
- "Shaadi ki tayyari shuru kar do."
- "آپ کی نوکری یقیناً لگے گی" — certainty with a verb outside the list (لگے گی, "will be landed").

The classes of paraphrase that remain undetected, in every language:
1. **Implication without an outcome verb:** "start preparing", "consider it settled", "it's on its way".
2. **Certainty carried by a verb outside the list:** لگے گی, बनेगी, "will land", "will come through".
3. **Certainty without a certainty word:** "it will happen" stated flatly, with no ضرور or "definitely". Neither the English nor the multilingual rules flag a plain future.
4. **Contradiction spread across sentences:** the claim is split so no single clause carries both parts.
5. **Number words and unlisted spellings:** forms the lists don't contain.

Other known limits:
- **Verb coverage is a list.** Future verbs other than "be / happen / get / come to pass" are not recognised after a certainty word.
- **Negation is clause-level.** A negator anywhere earlier in the clause exempts a claim. This is the same accepted residual as in English ("it is not surprising that…").
- **Weeks, months and years are not checked, in any language.** "2 ہفتوں میں", "3 महीने" and "in 2 weeks" all pass. The English check never covered them either. The prompt forbids converting days into weeks or months, so a validator rule would need an owner decision: a past reference ("for two months now") must stay valid.
- **Numbers written as words are not read.** پینتالیس دن and पैंतालीस दिन ("forty-five days") pass. Digits in any script are read.
- **Romanized spelling varies widely.** Common spellings are listed; uncommon ones are not.
- **The phrase lists are a draft** for Astro Sarfaraz's review, like Item 3's vocabulary.

The prompt rules that forbid these claims remain the first line of defence; this validator is the second.

## Production verification

This could not be verified from this environment, which has no Google Cloud or Firebase credentials. Repository history doesn't show the live version either: automated deploys have been skipped since 2026-09-06, and code comments point to deploys done by hand since then. **Production status: unverified.**

A Firebase CLI deploy does not record a git commit, so the source has to be identified from the deployment itself. With access to project `shams-app-4d0e7`:

```
gcloud functions describe discussReading --gen2 --region=asia-south1 --project=shams-app-4d0e7 \
  --format="value(updateTime,buildConfig.source.storageSource.bucket,buildConfig.source.storageSource.object)"
gcloud functions describe askWatchOracle --gen2 --region=asia-south1 --project=shams-app-4d0e7 \
  --format="value(updateTime,buildConfig.source.storageSource.bucket,buildConfig.source.storageSource.object)"
```

- `updateTime` gives the deploy time.
- If the source archive still exists, `gcloud storage cp gs://<bucket>/<object> .` downloads the exact source that was deployed.
- Comparing its `lib/` or `src/oracle/narrationValidator.ts` with the repository identifies the commit.
- If the archive is gone, only the deploy time is known, and production stays unverified.

## Before Item 4B

Narrating the first reading in Urdu or Hindi would send every reading, not only follow-ups, through this validator in those languages. Item 4A.1 closed the timing, date and planet-name gaps. Still open before 4B:

1. **An owner decision on weeks, months and years.** Whether "N weeks / N months" should be rejected outright, or allowed only when it matches the window.
2. **Real Urdu and Hindi model narration** run through the corpus harness. The current corpus is hand-written.
3. **Astro Sarfaraz's review** of the phrase and vocabulary lists.
