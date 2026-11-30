/**
 * exactMoon — the Moon's true sidereal longitude for display.
 * --------------------------------------------------------------------------
 * The same calculation buildChart() makes for the Moon, call for call:
 * resolveTimeScales → moonPosition (Meeus Ch.47, ≤10″) → Lahiri
 * tropicalToSidereal. The Sky Clock's planet table already reads buildChart,
 * so the Moon-sign and Manzil labels now agree with that table, on every
 * screen, to the arcsecond.
 *
 * It replaces displayLonSidereal('Moon', …) for those labels. That mean-
 * longitude formula ignores the Moon's orbital inequalities (the equation of
 * centre alone reaches ±6.3°) and uses a fixed 2025 ayanamsa, so it could be
 * several degrees off — about half a Manzil (12°51′) — and show the
 * neighbouring station near a boundary.
 *
 * Display only. Nothing here feeds a judgment: readings are cast server-side
 * by the Watch-RKP engine.
 */

import { resolveTimeScales } from '@astrology/primitives/julianDay';
import { moonPosition } from '@astrology/primitives/moshier/moon';
import { tropicalToSidereal } from '@astrology/primitives/ayanamsa';

/** Sidereal (Lahiri) apparent longitude of the Moon, degrees [0°, 360°). */
export function exactMoonSiderealLon(nowMs: number): number {
  const { jdtt } = resolveTimeScales(new Date(nowMs).toISOString());
  return tropicalToSidereal(moonPosition(jdtt).longitude, jdtt);
}
