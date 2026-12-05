# Web Oracle — scope (read-only investigation, no code written)

Status: **scope for owner review. Nothing here is authorized for build.** Based on reading the repository at `main` (+ PR #219); no live check. Updated 2026-12-05.

**Since the first version of this document**
- The old `web-app.html` demo (which made its own "judgment") was replaced by a judgment-free placeholder: commit `aee1730`, PR #219, unmerged. It is not the web Oracle.
- The signed specification now records this scope in Section 14A (web Oracle entry, marked NOT AUTHORIZED) and lists the web decisions as open owner items. Repository copy: `docs/spec/Shams_Al_Asrar_Oracle_Style_Specification_V1.1_OWNER_APPROVED_SIGNED.docx` (PR #219 branch, commit `e80bde5`). Section 15 of the spec is unchanged, as signed.
- PRs #217, #218 and #219 are still open and unmerged. App Quality and Functions Quality have not run on any of them because of the GitHub billing lock (not a code failure). Nothing is verified on a device or a live model.
- The owner still needs to confirm that no external copy of the old `web-app.html` is publicly served.

## 1. Goal and the rule that governs it
A browser version of the Oracle chat on the **same pipeline** as the app:

```
Oracle UI → askWatchOracle → server RKP Watch Engine → RKP judgment → responseComposer
         → Firestore / audit log → client
```
- Voice: browser speech-to-text → question text → the **same** `askWatchOracle`. No separate logic.
- Audio: text-to-speech of the server's `speakableText` only. It never judges.
- The web client never computes, re-derives or edits a verdict. It displays what the server returns.

## 2. What already exists and can be reused as-is (no backend rewrite)
| Piece | Fact found |
|---|---|
| `askWatchOracle` | `onCall`, region `asia-south1`, Auth required, `enforceAppCheck` on. Input (strict): `question` 5–500 chars, `questionLang`, `utcOffsetMinutes` (−720…840, 15-min steps), optional `seekerProfile`, `seekerName`, `motherName`, `requestId` (idempotency). No location needed. |
| `discussReading` | Follow-ups; names a `readingId` only, grounding loaded server-side. |
| `syncReadings`, `deleteReading`, `getQuota`, `deleteAccount` | Same Auth + App Check model. |
| Quota / idempotency / rate limit / refund on error | Server-side; shared per user with the app. |
| Firestore rules | A signed-in user can **read and delete only their own** `readings`; create/update only via functions. A web history view can read directly. |
| Response shape | `WatchOracleResponse` (`src/types/watchOracle.ts`), including server-computed `verdictLabel`, `speakableText`, `brandSeal`. |

## 3. What does NOT carry over (and why this is not just "build the same screens")
1. **The app UI is React Native.** It depends on native modules (MMKV, `@react-native-firebase/*`, reanimated, svg, `react-native-tts`, `@react-native-voice/voice`). They do not run in a browser.
2. **App Check:** the app uses Play Integrity. The web needs its own provider (reCAPTCHA Enterprise or v3) **registered in the Firebase console for a web app**. With enforcement on, un-registered web calls are rejected.
3. **Auth:** the app uses native email/password and native Google sign-in. Web needs the Firebase JS SDK (email/password, Google popup) plus the site's domain in Firebase's authorized domains.
4. **Hosting:** `firebase.json` serves only `hosting/` (legal pages) with `Cache-Control: public, max-age=86400` for everything. A web app needs its own build output, SPA rewrites, and different cache rules for the app shell.
5. **Payments:** coins/plans come from Google Play (Android) and a Razorpay webhook. No web checkout exists.
6. **History:** the app keeps history in local storage (MMKV) and syncs to Firestore. The web would read Firestore only.
7. **Voice in browsers:** speech recognition (Web Speech API) is not available in every browser (Firefox lacks it). Speech synthesis voices for Urdu/Hindi vary by device.

## 4. Recommended approach
**A separate lightweight web client (e.g. Vite + React + Firebase JS SDK), in its own `web/` folder**, not React Native Web.
- Share only **pure TypeScript**: response types, the Rahu/Ketu display helpers (`modernizeNodeNames`, `displayPlanetName`), i18n strings, verdict colour mapping.
- Do **not** import any engine code. The RKP engine stays server-only; `src/astrology` ↔ `functions/src/engine` sync is untouched.
- Rejected: React Native Web (pulls in native-module shims and risks the working app's build); a static page (cannot do the Oracle).

## 5. Phases
| Phase | Content | Depends on |
|---|---|---|
| 0 | Owner decisions (§6) and Firebase console setup (web app, App Check provider, authorized domains) | Owner |
| 1 | Shell, sign-in, ask (text) → render the reading from the server exactly as returned; loading / error / retry; handles the new retryable "unavailable" error | Phase 0 |
| 2 | History (Firestore read), follow-ups (`discussReading`), quota display, delete reading | 1 |
| 3 | Voice in (browser STT → same callable) and audio out (TTS of `speakableText`), with graceful fallback when unsupported | 2 |
| 4 | en / hi / ur incl. right-to-left, accessibility, share text | 2 |
| 5 | Web payments — **separate decision**, not in v1 | Owner |

## 6. Owner decisions needed
1. **Where it lives:** which domain/path (e.g. a subdomain vs `/app` on the current hosting).
2. **Who can use it in v1:** same accounts and same quota as the app? Free quota only, with "buy in the app" for more?
3. **Payments on web:** out of v1 (recommended) or in scope.
4. **Languages at launch:** English only, or en + hi + ur.
5. **Voice at launch:** include in v1 or after text works.
6. **Abuse control:** acceptable reCAPTCHA Enterprise cost/threshold for App Check on web.
7. **Spec items still open that the web inherits:** reading depth is not exposed on the callable (Quick/Extended unreachable); the Extended-only signature; spiritual library not verified (nothing shown until approved).

## 7. Dependencies and risks
- PRs **#217, #218, #219 are unmerged** and CI is blocked by the GitHub billing lock. The web should build against merged `main`; until then a web client could be tested only against the emulator.
- The new range enforcement (PR #218) can return a retryable "unavailable" error. The web needs a clear retry state, and I have not measured how often it happens with a live model.
- Production App Check enforcement means the web can only be tested end-to-end after the console setup; locally the Functions emulator turns enforcement off.
- Everything the spec requires of the app applies to the web: composed text shown as returned, server-derived verdict label, Rahu/Ketu names, no internal terminology, signature on Extended only.
- Security: CORS is handled by callables; add a CSP and keep `X-Frame-Options: DENY`; no secrets in the client; per-user rate limiting already exists server-side.
- Legal: privacy policy and terms already exist under `hosting/`; the web needs consent wording and account deletion (`deleteAccount` exists).

## 8. Verification plan (when built)
Playwright is available in this environment. Test against the Firebase emulators (Auth, Functions, Firestore): sign in → ask → reading renders verbatim → follow-up → history → error/retry. Assert that no verdict text is produced client-side. Production correctness needs a separate live check; passing tests will not prove it.

## 9. Decisions still open (unchanged, none answered yet)
Domain or path; free quota only versus payments; launch languages; voice in the first version; reCAPTCHA cost and threshold. The earlier recommendations stand: separate lightweight web client, payments left out of the first version, build only after #217, #218 and #219 are merged to `main`.

## 10. Not authorized
This document authorizes no code, no console change and no deployment.
