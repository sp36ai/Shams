/**
 * Guard: the Astronomical RKP system stays removed.
 * --------------------------------------------------------------------------
 * Owner decision 2026-11-29: Digital Watch RKP is the sole astrology and
 * judgment engine. KP sub-lords, Placidus cusps, nakshatra/Vimshottari
 * tables, the five Ruling Planets / Hora-witness architecture and the KP
 * promise/denial engine were removed, and must not come back through an
 * import, a fallback or a renamed helper.
 *
 * This scans application source (client `src/` and server `functions/src/`,
 * tests excluded) for the removed modules and entry points. Hora and Day
 * Lord survive ONLY as display readouts in primitives/horaClock.ts, which
 * the judgment layer must never import.
 */

import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

const ROOT = join(__dirname, '..', '..');
const SCAN_DIRS = [join(ROOT, 'src'), join(ROOT, 'functions', 'src')];

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === '__tests__' || name === 'node_modules' || name === 'lib') {
        continue;
      }
      out.push(...sourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
      out.push(full);
    }
  }
  return out;
}

/** Removed modules — any import path ending in one of these is forbidden. */
const FORBIDDEN_IMPORTS: readonly RegExp[] = [
  /from ['"][^'"]*\/(subLord|houseCusps|rulingPlanets|nakshatras|vimshottari|judgeHorary|significators)['"]/,
  /from ['"][^'"]*\/kp\/[^'"]*['"]/,
  /require\(['"][^'"]*\/kp\/[^'"]*['"]\)/,
];

/** Removed entry points — must not be re-declared or called anywhere. */
const FORBIDDEN_SYMBOLS: readonly RegExp[] = [
  /\bgetSubLords\b/,
  /\bgetRulingPlanets\b/,
  /\bcomputeHouseCusps\b/,
  /\bnakshatraName\b/,
  /\bNAKSHATRAS\b/,
  /\bNAKSHATRA_LORDS\b/,
  /\bplacidusIntermediateCusp\b/,
];

describe('Astronomical RKP removal guard', () => {
  const files = SCAN_DIRS.flatMap(sourceFiles);

  it('scans a real source tree', () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it('imports none of the removed KP modules', () => {
    const hits = files.flatMap(file => {
      const text = readFileSync(file, 'utf8');
      return FORBIDDEN_IMPORTS.filter(re => re.test(text)).map(
        re => `${relative(ROOT, file)} :: ${re.source}`,
      );
    });
    expect(hits).toEqual([]);
  });

  it('declares or calls none of the removed KP entry points', () => {
    const hits = files.flatMap(file => {
      const text = readFileSync(file, 'utf8');
      return FORBIDDEN_SYMBOLS.filter(re => re.test(text)).map(
        re => `${relative(ROOT, file)} :: ${re.source}`,
      );
    });
    expect(hits).toEqual([]);
  });

  it('keeps the display-only Hora clock out of the judgment layer', () => {
    const judgmentLayer = files.filter(f =>
      /(astrology|engine)[\\/]rkp[\\/]|[\\/]oracle[\\/]|askWatchOracle\.ts$|discussReading\.ts$/.test(
        f,
      ),
    );
    expect(judgmentLayer.length).toBeGreaterThan(5);
    const hits = judgmentLayer.filter(f => /horaClock/.test(readFileSync(f, 'utf8')));
    expect(hits.map(f => relative(ROOT, f))).toEqual([]);
  });

  it('shows the Moon as a Manzil, not a Nakshatra, on the Sky Clock', () => {
    const sky = readFileSync(join(ROOT, 'src', 'screens', 'SkyClockScreen.tsx'), 'utf8');
    expect(sky).toMatch(/label="Manzil"/);
    expect(sky).not.toMatch(/label="Nakshatra"/);
  });
});
