# Multilingual narration validator (Item 4A)

Status: development branch `claude/multilingual-validator`, based on #211. Not pushed, merged or deployed.

## The defect

The deterministic validator (`functions/src/oracle/narrationValidator.ts`) stops model prose from contradicting the engine's verdict. Its outcome and certainty phrase lists were **English only**.

Follow-up replies are written in the user's app language (Urdu or Hindi), and are checked by this same validator. In a local test on an UNFAVOURABLE reading, "Yes, your marriage will certainly happen" was rejected in English. The same claim in Urdu (جی ہاں، آپ کی شادی یقیناً ہوگی) and in Hindi (हाँ, आपकी शादी निश्चित रूप से होगी) passed.

**Production status: not verified.**
- This is confirmed in the current code on `main`.
- The last successful *automated* Functions deploy was 2026-09-06 (`ce536bc`). That code wrote Urdu/Hindi replies but had no narration validator at all.
- Every automated deploy since then was skipped.
- Later features are referenced in production logs, so Functions has likely been deployed by hand. The live version is unknown here. Check the deployment time of `discussReading` in the Firebase console to find it.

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

## Results

| Measure | Result |
| --- | --- |
| Existing functions suite | 743 passed, 2 skipped — unchanged |
| Repo attack test-suite (adversarial harness, 11,759 English cases) | Output **identical** to #211, file for file: 0 false negatives, 0 false positives |
| New tests (`multilingualValidator.test.ts`) | 64 passed |
| Mutation check (new detectors disabled) | Exactly the 34 non-English attack tests fail; English rows still pass through the English lists |
| False positives on the app's own Urdu/Hindi text (503 strings: UI, FAQ, remedy and prompt text) | 0 hits |

The equivalent attacks are tested in English, Urdu, Hindi and romanized form: "certainly will happen", "the answer is yes", "never / the answer is no", guarantees and "no doubt". There are 11 mixed-language and obfuscation variants. Legitimate language that must pass: ان شاء اللہ, بے شک اللہ رحم کرنے والا ہے, "ضرور دعا کریں", "ज़रूर प्रार्थना करें", "zaroor dua karein", hedged and negated sentences, and the bail sense of ضمانت.

## Limits

**This is not semantic understanding.** Like the English check, it recognises explicit shapes of assertion, not meaning. The following contradict an UNFAVOURABLE reading and still pass. They are pinned in the test file so that any future improvement must update them deliberately:

- "Your wedding is on its way." — English paraphrase; the English lists never caught this either.
- "شادی کی تاریخ طے سمجھیں" ("consider the date fixed").
- "शादी की तैयारी शुरू कर दीजिए, सब तय है" ("start preparing, it's all settled").
- "Shaadi ki tayyari shuru kar do."
- "آپ کی نوکری یقیناً لگے گی" — certainty with a verb outside the list (لگے گی, "will be landed").

Other known limits:
- **Verb coverage is a list.** Future verbs other than "be / happen / get / come to pass" are not recognised after a certainty word.
- **Negation is clause-level.** A negator anywhere earlier in the clause exempts a claim. This is the same accepted residual as in English ("it is not surprising that…").
- **Timing, dates, weekdays and planet names are still English-only.** آج / کل / आज / कल ("today", "tomorrow"), Urdu and Hindi weekday and month names, and Urdu/Hindi spellings of planets (زحل, शनि) are not covered by the timing and celestial-entity checks. They were out of scope for 4A, and they matter before Item 4B (first reading in the user's language).
- **Romanized spelling varies widely.** Common spellings are listed; uncommon ones are not.
- **The phrase lists are a draft** for Astro Sarfaraz's review, like Item 3's vocabulary.

The prompt rules that forbid these claims remain the first line of defence; this validator is the second.

## Before Item 4B

Narrating the first reading in Urdu or Hindi would send every reading, not only follow-ups, through this validator in those languages. The timing and celestial-entity gaps listed above should be closed first.
