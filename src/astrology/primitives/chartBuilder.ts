/**
 * chartBuilder — the real sky at a moment, for the Watch-RKP engine.
 * --------------------------------------------------------------------------
 * The single public entry point for the astronomy layer. Input is a UTC
 * instant; output is the Lahiri-sidereal position of the nine planets.
 *
 * Output: immutable Chart object (see types/chart.ts)
 *
 * Determinism guarantee:
 *   Same iso8601 → identical Chart. No random, no clock, no location —
 *   apparent geocentric longitudes are the same for every observer.
 *
 * Pipeline order:
 *   1. Time scales: ISO → JDut → JDtt
 *   2. Ayanamsa: Lahiri(JDtt)
 *   3. Planet positions (tropical) → subtract ayanamsa → sidereal
 *   4. Per-planet: sign, degree in sign, combust, retrograde
 *   5. Assemble Chart record
 *
 * REMOVED 2026-11-29 (owner decision — Astronomical RKP removed entirely):
 * Placidus/Porphyry house cusps, RAMC/obliquity for cusps, nakshatra, pada,
 * nakshatra/sub/sub-sub lords and the KP Ruling-Planet set. The Watch-RKP
 * frame never used any of them: houses come from the watch minute
 * (rkp/watchGrid.ts). Day Lord and Hora Lord for display live in
 * horaClock.ts and are never part of a Chart.
 */

import { resolveTimeScales } from './julianDay';
import { lahiriAyanamsa, tropicalToSidereal } from './ayanamsa';
import { normalize360 } from './angles';
import { COMBUSTION_THRESHOLD_DEG, PlanetIndex } from './constants';

import { sunPosition } from './moshier/sun';
import { moonPosition } from './moshier/moon';
import {
  mercuryPosition,
  venusPosition,
  marsPosition,
  jupiterPosition,
  saturnPosition,
  rahuPosition,
  ketuPosition,
} from './moshier/planets';

import type { Chart, PlanetPosition, Planet, SignIndex } from '../types/chart';
import type { JDtt } from './julianDay';

/**
 * 2.1.0 (2026-11-29): Astronomical RKP removed — chart no longer carries
 * cusps, nakshatra or sub-lord fields. Planet positions, retrograde and
 * combustion are byte-identical to 2.0.0-moshier (regression-frozen in
 * functions/src/__tests__/watchRkpRegression.test.ts).
 */
export const ENGINE_VERSION = '2.1.0-watch';

// ────────────────────────────────────────────────────────────────────────────
// Daily speed (degrees/day) — finite difference over ±12h
// ────────────────────────────────────────────────────────────────────────────

type PositionFn = (jdtt: JDtt) => { longitude: number };

function dailySpeed(positionFn: PositionFn, jdtt: JDtt): number {
  const ahead = positionFn((jdtt + 0.5) as JDtt);
  const behind = positionFn((jdtt - 0.5) as JDtt);
  let diff = ahead.longitude - behind.longitude;
  // Unwrap across 0°/360° boundary
  if (diff > 180) {
    diff -= 360;
  }
  if (diff < -180) {
    diff += 360;
  }
  return diff;
}

// ────────────────────────────────────────────────────────────────────────────
// Combust check
// ────────────────────────────────────────────────────────────────────────────

function isCombust(
  planetSiderealLon: number,
  sunSiderealLon: number,
  planetIndex: PlanetIndex,
  isRetrograde: boolean,
): boolean {
  const threshold = COMBUSTION_THRESHOLD_DEG[planetIndex];
  if (threshold === undefined) {
    return false;
  }

  // Mercury/Venus have tighter retrograde thresholds (classical rule)
  let effectiveThreshold = threshold;
  if (planetIndex === PlanetIndex.Mercury && isRetrograde) {
    effectiveThreshold = 12;
  }
  if (planetIndex === PlanetIndex.Venus && isRetrograde) {
    effectiveThreshold = 8;
  }

  const diff = Math.abs(normalize360(planetSiderealLon - sunSiderealLon + 180) - 180);
  return diff < effectiveThreshold;
}

// ────────────────────────────────────────────────────────────────────────────
// Assemble PlanetPosition from raw data
// ────────────────────────────────────────────────────────────────────────────

function buildPlanetPosition(
  planet: Planet,
  tropicalLon: number,
  latitude: number,
  speed: number,
  jdtt: JDtt,
  sunSiderealLon: number,
  planetIndex: PlanetIndex,
): PlanetPosition {
  const siderealLon = tropicalToSidereal(tropicalLon, jdtt);
  const isRetrograde = speed < 0;

  return {
    planet,
    siderealLongitude: siderealLon,
    siderealLatitude: latitude,
    dailySpeed: speed,
    isRetrograde,
    isCombust: isCombust(siderealLon, sunSiderealLon, planetIndex, isRetrograde),
    sign: (Math.floor(siderealLon / 30) + 1) as SignIndex,
    degreeInSign: siderealLon % 30,
  };
}

// ────────────────────────────────────────────────────────────────────────────
// Main entry point
// ────────────────────────────────────────────────────────────────────────────

/**
 * The real sidereal sky for a moment.
 *
 * @param iso8601  Timestamp string (UTC `Z` or an explicit offset)
 * @returns        Immutable Chart object
 */
export function buildChart(iso8601: string): Chart {
  // Step 1: Time scales
  const { jdut, jdtt } = resolveTimeScales(iso8601);

  // Step 2: Ayanamsa
  const ayanamsaValue = lahiriAyanamsa(jdtt);

  // Step 3: Planet tropical positions
  const sunPos = sunPosition(jdtt);
  const moonPos = moonPosition(jdtt);

  const sunSidLon = tropicalToSidereal(sunPos.longitude, jdtt);

  const planetData: Array<{
    planet: Planet;
    index: PlanetIndex;
    tropical: number;
    lat: number;
    speed: number;
  }> = [
    {
      planet: 'Sun',
      index: PlanetIndex.Sun,
      tropical: sunPos.longitude,
      lat: 0,
      speed: dailySpeed(sunPosition, jdtt),
    },
    {
      planet: 'Moon',
      index: PlanetIndex.Moon,
      tropical: moonPos.longitude,
      lat: moonPos.latitude,
      speed: dailySpeed(moonPosition, jdtt),
    },
    {
      planet: 'Mars',
      index: PlanetIndex.Mars,
      tropical: marsPosition(jdtt).longitude,
      lat: 0,
      speed: dailySpeed(marsPosition, jdtt),
    },
    {
      planet: 'Mercury',
      index: PlanetIndex.Mercury,
      tropical: mercuryPosition(jdtt).longitude,
      lat: 0,
      speed: dailySpeed(mercuryPosition, jdtt),
    },
    {
      planet: 'Jupiter',
      index: PlanetIndex.Jupiter,
      tropical: jupiterPosition(jdtt).longitude,
      lat: 0,
      speed: dailySpeed(jupiterPosition, jdtt),
    },
    {
      planet: 'Venus',
      index: PlanetIndex.Venus,
      tropical: venusPosition(jdtt).longitude,
      lat: 0,
      speed: dailySpeed(venusPosition, jdtt),
    },
    {
      planet: 'Saturn',
      index: PlanetIndex.Saturn,
      tropical: saturnPosition(jdtt).longitude,
      lat: 0,
      speed: dailySpeed(saturnPosition, jdtt),
    },
    {
      planet: 'Rahu',
      index: PlanetIndex.Rahu,
      tropical: rahuPosition(jdtt).longitude,
      lat: 0,
      speed: -0.053,
    },
    {
      planet: 'Ketu',
      index: PlanetIndex.Ketu,
      tropical: ketuPosition(jdtt).longitude,
      lat: 0,
      speed: -0.053,
    },
  ];

  // Step 4: Build planet positions
  const planetsRecord = {} as Record<Planet, PlanetPosition>;
  for (const pd of planetData) {
    planetsRecord[pd.planet] = buildPlanetPosition(
      pd.planet,
      pd.tropical,
      pd.lat,
      pd.speed,
      jdtt,
      sunSidLon,
      pd.index,
    );
  }

  // Step 5: Assemble Chart
  return Object.freeze({
    momentUtc: iso8601,
    julianDayUt: jdut,
    ayanamsa: 'lahiri',
    ayanamsaValue,
    planets: Object.freeze(planetsRecord),
    engineVersion: ENGINE_VERSION,
  } satisfies Chart);
}
