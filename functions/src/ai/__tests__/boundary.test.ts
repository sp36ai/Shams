/**
 * Architectural boundaries of the AI orchestration layer.
 *  1. src/ai/ never imports the Watch-RKP engine: it cannot compute or alter
 *     a judgment, only carry prose about one.
 *  2. The mobile app never holds a provider key or calls a provider.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, resolve } from 'path';
import { describe, expect, it } from 'vitest';

function filesUnder(dir: string, exts: readonly string[]): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '__tests__' || name === '__mocks__') {
      continue;
    }
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      out.push(...filesUnder(p, exts));
    } else if (exts.some(e => name.endsWith(e))) {
      out.push(p);
    }
  }
  return out;
}

const AI_DIR = resolve(__dirname, '..');
const APP_SRC = resolve(__dirname, '../../../../src');

describe('orchestration is independent of the judgment engine', () => {
  it('no file in src/ai imports engine, astrology or judgment code', () => {
    const offenders = filesUnder(AI_DIR, ['.ts']).filter(f =>
      /from\s+['"][^'"]*(\/engine\/|\/astrology\/|watchJudgment|diagnosis|remedySelection)[^'"]*['"]/.test(
        readFileSync(f, 'utf8'),
      ),
    );
    expect(offenders).toEqual([]);
  });
});

describe('no provider secrets or endpoints in the mobile app', () => {
  it('src/ has no provider key names or API hosts', () => {
    const pattern =
      /api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis\.com|ANTHROPIC_API_KEY|OPENAI_API_KEY|GEMINI_API_KEY|SHAMS_AI_CONFIG/;
    const offenders = filesUnder(APP_SRC, ['.ts', '.tsx', '.js', '.json']).filter(f =>
      pattern.test(readFileSync(f, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
