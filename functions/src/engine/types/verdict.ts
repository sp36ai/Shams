/**
 * Verdict types — Shams al-Asrār
 * --------------------------------------------------------------------------
 * The persisted verdict vocabulary written to /readings/{id}.verdict by
 * askWatchOracle (see STATE_TO_VERDICT there).
 *
 * The retired KP judgment engine's output contract (significator sets,
 * Moon sub-lord, cusp detail, Ruling-Planet snapshot, transit triggers)
 * used to live here. It was removed with the Astronomical RKP system on
 * 2026-11-29 — see docs/archive/README.md. Historical readings that still
 * carry those fields in Firestore are left untouched and are read
 * tolerantly by the History screen; no live code produces that shape.
 */

/**
 * Stored verdicts. 'DENIED' is never produced by the Watch-RKP engine; it is
 * kept so readings recorded before the Watch migration still type-check.
 */
export type VerdictKind = 'YES' | 'NO' | 'CONDITIONAL' | 'DELAYED' | 'UNCLEAR' | 'DENIED';
