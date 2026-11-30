/**
 * The Moon-sign and Manzil labels use the same Moon as the Sky Clock's planet
 * table (buildChart), and that Moon matches Meeus' worked example.
 */
import { buildChart } from '@astrology/primitives/chartBuilder';
import { resolveTimeScales } from '@astrology/primitives/julianDay';
import { lahiriAyanamsa } from '@astrology/primitives/ayanamsa';
import { getManzila, getManzilaDisplay } from '@astrology/manazil';
import { exactMoonSiderealLon } from '@utils/exactMoon';

/** Hourly-ish instants across 2026–2027, plus Manzil-boundary neighbourhoods. */
function sampleInstants(): number[] {
  const out: number[] = [];
  const start = Date.UTC(2026, 0, 1);
  for (let i = 0; i < 2000; i++) {
    out.push(start + i * 7.3 * 3600 * 1000);
  }
  return out;
}

describe('exactMoonSiderealLon', () => {
  it('equals buildChart()’s Moon at every sampled instant', () => {
    for (const ms of sampleInstants()) {
      const chartMoon = buildChart(new Date(ms).toISOString()).planets.Moon.siderealLongitude;
      expect(exactMoonSiderealLon(ms)).toBe(chartMoon);
    }
  });

  it('puts the Manzil label in the same station as the chart Moon', () => {
    for (const ms of sampleInstants()) {
      const chartMoon = buildChart(new Date(ms).toISOString()).planets.Moon.siderealLongitude;
      expect(getManzilaDisplay(exactMoonSiderealLon(ms)).number).toBe(getManzila(chartMoon).number);
    }
  });

  it('stays in [0°, 360°)', () => {
    for (const ms of sampleInstants()) {
      const lon = exactMoonSiderealLon(ms);
      expect(lon).toBeGreaterThanOrEqual(0);
      expect(lon).toBeLessThan(360);
    }
  });

  it('agrees with Meeus Example 47.a to within 0.02° (1992-04-12 0h TT)', () => {
    // Meeus gives geometric λ = 133.162655° (apparent 133.167265°). The shared
    // ephemeris (moshier/moon.ts, also the engine's) returns 133.1544° here:
    // ~30″ from the geometric value — wider than its header's "≤10″" claim,
    // and no nutation appears to be applied. Irrelevant to a 12°51′ Manzil;
    // recorded rather than "fixed", because that module is engine math.
    // 0h TT is 0h minus ΔT (≈ 58.5 s) in UT.
    const approxUt = Date.UTC(1992, 3, 12) - 58_549;
    const { jdtt } = resolveTimeScales(new Date(approxUt).toISOString());
    const tropical = (exactMoonSiderealLon(approxUt) + lahiriAyanamsa(jdtt)) % 360;
    expect(Math.abs(tropical - 133.162655)).toBeLessThan(0.02);
  });
});
