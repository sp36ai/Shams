/**
 * Chart types — Shams al-Asrār
 * --------------------------------------------------------------------------
 * Strict, immutable interfaces describing the OUTPUT of the ephemeris layer
 * (real sidereal planet positions) consumed by the Watch-RKP chart
 * (rkp/watchChart.ts). The KP-era fields — nakshatra, pada, nakshatra/sub/
 * sub-sub lords, Placidus cusps and the Ruling-Planet set — were removed
 * with the Astronomical RKP system on 2026-11-29.
 *
 * Design rules followed:
 *   - All angular values in DECIMAL DEGREES (not d/m/s strings). Conversion
 *     to display strings happens in narration.ts only.
 *   - Longitudes are SIDEREAL (Lahiri-corrected), not tropical. The ephemeris
 *     layer subtracts ayanamsa once at the boundary; the judgment layer
 *     never sees tropical values.
 *   - All values are NUMBERS, never strings, except enum identifiers.
 *   - `readonly` everywhere — charts are immutable artifacts. A Prashna chart
 *     is a snapshot; mutation has no semantic meaning.
 *   - No `Date` objects in interfaces (only ISO strings). Prevents accidental
 *     timezone-shift bugs and makes JSON persistence trivial.
 */

// ── Enums ──────────────────────────────────────────────────────────────────

/**
 * The 9 grahas of Vedic astrology, in canonical RKP order.
 *
 * Note: Rahu and Ketu are the lunar nodes (mathematical points, not bodies).
 * They are always retrograde in mean-node calculation; in true-node mode
 * they oscillate between direct and retrograde. RKP rules use MEAN nodes.
 */
export type Planet =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu';

export const PLANETS: readonly Planet[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
  'Rahu',
  'Ketu',
] as const;

/**
 * Sign indices: 1 = Aries, 12 = Pisces. Using 1-based to match the Vedic
 * convention used throughout the rules tables — switching to 0-based here
 * would force every rule lookup to do `index - 1` arithmetic.
 */
export type SignIndex = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/** House indices: 1 = Lagna (Ascendant), 12 = 12th house. 1-based. */
export type HouseIndex = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/** Ayanamsa system. Watch-RKP uses Lahiri (a.k.a. Chitrapaksha). */
export type Ayanamsa = 'lahiri';

// ── Per-planet position ────────────────────────────────────────────────────

export interface PlanetPosition {
  readonly planet: Planet;

  /** Sidereal longitude in decimal degrees, [0, 360). Lahiri-corrected. */
  readonly siderealLongitude: number;

  /** Sidereal latitude (ecliptic) in decimal degrees. Range typically [-7, 7]. */
  readonly siderealLatitude: number;

  /**
   * Daily motion in longitude, in degrees/day.
   * Negative => retrograde. Used for retrograde detection without ambiguity.
   */
  readonly dailySpeed: number;

  /** True if dailySpeed < 0 (retrograde). Pre-computed for convenience. */
  readonly isRetrograde: boolean;

  /**
   * True if planet is within Sun's combust orb (planet-specific, classical):
   *   Mercury: 14°, Venus: 10°, Mars: 17°, Jupiter: 11°, Saturn: 15°,
   *   Moon: 12°. Sun never combust. Rahu/Ketu never marked combust in RKP.
   */
  readonly isCombust: boolean;

  /** Sign occupied (1=Aries..12=Pisces). Derived from siderealLongitude. */
  readonly sign: SignIndex;

  /** Degrees within the sign, [0, 30). */
  readonly degreeInSign: number;
}

// ── The chart itself ───────────────────────────────────────────────────────

/**
 * The real sky at a moment: sidereal positions of the nine planets.
 * Produced by primitives/chartBuilder.ts; the Watch-RKP chart places these
 * planets into the watch-selected whole-sign frame. Location-free: apparent
 * geocentric longitudes are identical for every observer at an instant.
 *
 * IMMUTABLE. The same timestamp MUST always produce an identical chart —
 * this is the trust anchor of the deterministic engine.
 */
export interface Chart {
  /** ISO 8601 UTC timestamp of the question moment. */
  readonly momentUtc: string;

  /** Julian Day (UT) of the chart moment. Provided for traceability. */
  readonly julianDayUt: number;

  /** Ayanamsa system used (always 'lahiri'). */
  readonly ayanamsa: Ayanamsa;

  /** Ayanamsa value at this moment, in decimal degrees. */
  readonly ayanamsaValue: number;

  /** All 9 grahas, indexed by Planet enum (Map-shape via record). */
  readonly planets: Readonly<Record<Planet, PlanetPosition>>;

  /**
   * Engine version that produced this chart. Bumped whenever the ephemeris
   * or chart layer changes. History records pin this so old readings remain
   * traceable.
   */
  readonly engineVersion: string;
}
