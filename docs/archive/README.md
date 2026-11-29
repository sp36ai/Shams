# docs/archive — obsolete historical material

**Status: OBSOLETE. Do not implement from anything in this folder.**

On 2026-11-29 the owner confirmed the final engine architecture:

> One application. One original Watch-RKP engine. One consistent Astro Sarfaraz Oracle.

Digital Watch RKP (5-minute watch Lagna, whole-sign sidereal houses,
Lagnesh–al-Qamar–Karyesh judgment) is the sole astrology and judgment
engine. The Astronomical RKP / KP system was **removed from the code**:

- KP sub-lord and sub-sub-lord calculation, nakshatra and Vimshottari tables
- Placidus/Porphyry cusps and KP horary charting
- Four-level significator chains and the Kotamraju filter
- The five Ruling Planets and the Hora-witness architecture
- The KP promise/denial engine and the `askOracle` callable

The files here describe that removed system. They are kept, unedited apart
from an "obsolete" banner, because they are part of the project's audit
history. Links inside them can point to files that no longer exist.

| File                                   | What it was                                          |
| -------------------------------------- | ---------------------------------------------------- |
| `RKP_KP_FORENSIC_AUDIT.md`             | KP/RKP engine forensic audit                         |
| `PRODUCTION_AUDIT_2026-08-23.md`       | Production audit of the dual-engine era              |
| `PHASE_1_HARDENING_PLAN.md`            | KP-era hardening plan                                |
| `COMPLETE_ARCHITECTURE_ANALYSIS.md`    | Architecture with the KP engine active               |
| `ARCHITECTURE_AND_FLOWS_REPORT.md`     | Flows through `askOracle`                            |
| `APP_PRESENT_STATUS_2026-05-05.md`     | May 2026 status report                               |
| `AUDIT_PROGRESS.md`                    | Audit progress log (KP path)                         |
| `DEPLOYMENT_VERIFICATION_CHECKLIST.md` | Checklist built around `judgeHorary.ts`              |
| `IMMEDIATE_ACTION_ITEMS_COMPLETED.md`  | KP promise-layer work items                          |
| `PRODUCTION_READINESS_AUDIT.md`        | Readiness audit naming `askOracle`                   |
| `FIREBASE_IMPLEMENTATION_STATUS.md`    | Moon sub-lord / Ruling Planet scoring                |
| `FIREBASE_SECURITY_ARCHITECTURE.md`    | Security design around the KP engine                 |
| `SECURITY_STRATEGY.md`                 | Protecting the client-side KP tables                 |
| `WATCH_ORACLE_UI_GUIDE.md`             | Dual-engine (`askOracle` + `askWatchOracle`) UI      |
| `web-app.html`                         | The original HTML prototype, including its KP engine |

**Not archived, on purpose:**

- `docs/audit/` — the dated audit trail. Phases written before 2026-11-29
  describe a codebase that still contained the KP modules; they are records of
  that time and are left as written.
- `docs/RKP_RULES_FROM_SARFARAZ.md` — its house matrix (§1) and question
  keywords (§2) are still the source of `src/astrology/rkp/question/`. Its KP
  sections are marked obsolete in place. It is superseded by the owner's
  Rulebook v0.1 once that is committed to the repo.
- The 28 Al-Manāzil al-Qamar (`src/astrology/manazil.ts`) — Arabic lunar
  mansion vocabulary, independent of KP, still used by the app.
