/**
 * RKP watch chart — real planets placed into the watch-selected house frame.
 * --------------------------------------------------------------------------
 * Assembles the Digital Watch Oracle chart:
 *
 *   1. The watch minute selects the 1st Ghar        → watchGrid.ts
 *   2. The twelve signs rotate through the Ghars    → watchGrid.ts
 *   3. REAL sidereal planet positions are computed  → primitives/chartBuilder
 *   4. Each planet drops into the Ghar its real sign occupies
 *   5. Dignity and aspects are read off the tables  → rules.ts
 *
 * Step 3 is the point worth protecting: the planets are not simulated. They
 * come from the same Meeus/VSOP87 ephemeris the sky-frame chart builder uses,
 * with
 * genuine sidereal longitudes, retrograde motion and combustion. Only the
 * HOUSE FRAME is watch-derived (see the header of watchGrid.ts).
 *
 * NO LOCATION — AND THAT IS EXACT, NOT AN APPROXIMATION
 *   Planetary positions derive from `jdtt` alone: they are apparent geocentric
 *   longitudes, identical for every observer on Earth at a given instant to
 *   well within this ephemeris's arc-minute accuracy. The house frame comes
 *   from the watch minute, so no location is needed at all — which is what
 *   lets a reading run the instant the app opens, with nothing asked of the
 *   querent. (Horizon-computed cusps belonged to the removed Astronomical
 *   RKP engine and no longer exist in this codebase.)
 */

import { buildChart } from '@astrology/primitives/chartBuilder';
import type { Planet, PlanetPosition, SignIndex } from '@astrology/types/chart';
import { PLANETS } from '@astrology/types/chart';

import {
  HOUSE_NUMBERS,
  PLANET_NAME,
  SIGN_META,
  type Direction,
  type HouseNumber,
  type Polarity,
} from './nomenclature';
import { dignityOf, housesAspectedBy, type Dignity } from './rules';
import { signOfHouse, watchWindowFromIso, type WatchWindow } from './watchGrid';

export interface WatchPlanet {
  readonly planet: Planet;
  /** Classical Arabic/Urdu name, e.g. "Zuhal". */
  readonly name: string;
  /** Real sidereal sign occupied. */
  readonly sign: SignIndex;
  /** Real degrees within that sign, [0, 30). */
  readonly degreeInSign: number;
  /** The Ghar this planet falls in, under the watch frame. */
  readonly house: HouseNumber;
  readonly isRetrograde: boolean;
  readonly isCombust: boolean;
  readonly dignity: Dignity;
  /** Ghars this planet casts an aspect on. */
  readonly aspects: readonly HouseNumber[];
}

export interface WatchHouse {
  readonly house: HouseNumber;
  readonly sign: SignIndex;
  /** Display form, e.g. "Burj Jadi". */
  readonly signName: string;
  /** Domicile ruler of the sign on this Ghar. */
  readonly ruler: Planet;
  readonly rulerName: string;
  readonly direction: Direction;
  readonly polarity: Polarity;
  /** Planets sitting in this Ghar. */
  readonly occupants: readonly Planet[];
  /** Planets aspecting this Ghar from elsewhere. */
  readonly aspectedBy: readonly Planet[];
}

export interface WatchChart {
  /** The moment as supplied, preserved verbatim for traceability. */
  readonly moment: string;
  readonly window: WatchWindow;
  readonly lagnaSign: SignIndex;
  readonly lagnaSignName: string;
  readonly lagnaRuler: Planet;
  /** Twelve Ghars, index 0 = 1st Ghar. */
  readonly houses: readonly WatchHouse[];
  readonly planets: Readonly<Record<Planet, WatchPlanet>>;
}

/**
 * Build the watch chart for a moment.
 *
 * @param iso8601  Moment of asking, ISO 8601. MUST carry the querent's local
 *                 offset (e.g. `2026-08-08T11:13:00+05:30`) — the watch minute
 *                 is read from the literal minute field. See watchGrid.ts.
 */
export function buildWatchChart(iso8601: string): WatchChart {
  const window = watchWindowFromIso(iso8601);
  const lagnaSign = window.lagnaSign;

  // Real ephemeris — the nine planets' sidereal positions at this instant.
  const { planets: realPlanets } = buildChart(iso8601);

  // Place each planet into the Ghar whose sign it really occupies.
  const placed = {} as Record<Planet, WatchPlanet>;
  for (const planet of PLANETS) {
    const real: PlanetPosition = realPlanets[planet];
    const house = (((real.sign - lagnaSign + 12) % 12) + 1) as HouseNumber;
    placed[planet] = {
      planet,
      name: PLANET_NAME[planet],
      sign: real.sign,
      degreeInSign: real.degreeInSign,
      house,
      isRetrograde: real.isRetrograde,
      isCombust: real.isCombust,
      dignity: dignityOf(planet, real.sign),
      aspects: housesAspectedBy(planet, house),
    };
  }

  const houses: WatchHouse[] = HOUSE_NUMBERS.map(house => {
    const sign = signOfHouse(lagnaSign, house);
    const meta = SIGN_META[sign];
    return {
      house,
      sign,
      signName: `Burj ${meta.name}`,
      ruler: meta.ruler,
      rulerName: PLANET_NAME[meta.ruler],
      direction: meta.direction,
      polarity: meta.polarity,
      occupants: Object.freeze(PLANETS.filter(p => placed[p].house === house)),
      aspectedBy: Object.freeze(PLANETS.filter(p => placed[p].aspects.includes(house))),
    };
  });

  return {
    moment: iso8601,
    window,
    lagnaSign,
    lagnaSignName: `Burj ${SIGN_META[lagnaSign].name}`,
    lagnaRuler: SIGN_META[lagnaSign].ruler,
    houses: Object.freeze(houses),
    planets: Object.freeze(placed),
  };
}

/** Convenience accessor — the Ghar record for a house number. */
export function houseOf(chart: WatchChart, house: HouseNumber): WatchHouse {
  const found = chart.houses[house - 1];
  if (found === undefined) {
    throw new RangeError(`[rkp] Chart has no ${house}th Ghar — chart is malformed.`);
  }
  return found;
}
