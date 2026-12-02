/**
 * Runs the real-output harness with YOUR key. Keep the key in your environment:
 *   ANTHROPIC_API_KEY=... npx vite-node scripts/run-output-harness.ts --out-dir=/path/outside/repo
 * Writes harness-records.jsonl and summary.json. Do not commit the output.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runOutputHarness, summarise } from '../src/oracle/outputHarness';

const outArg = process.argv.find(a => a.startsWith('--out-dir='));
if (!process.env.ANTHROPIC_API_KEY) {
  console.error('ANTHROPIC_API_KEY is not set. Nothing was run.');
  process.exit(1);
}
if (!outArg) {
  console.error('Pass --out-dir=<directory outside the repository>.');
  process.exit(1);
}
const outDir = resolve(outArg.slice('--out-dir='.length));
mkdirSync(outDir, { recursive: true });

const records = await runOutputHarness();
writeFileSync(
  join(outDir, 'harness-records.jsonl'),
  records.map(r => JSON.stringify(r)).join('\n') + '\n',
  'utf8',
);
const summary = summarise(records);
writeFileSync(join(outDir, 'summary.json'), JSON.stringify(summary, null, 2), 'utf8');
console.log(JSON.stringify(summary, null, 2));
console.log(`Records written to ${join(outDir, 'harness-records.jsonl')}`);
