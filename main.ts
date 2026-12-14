// Pasang Surut — hand-in program for the turn-based tactics bounty.
// Copies the static game and its screenshots into the output directory
// and writes the dossier the judge reads, using the kit's own library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The grader's /output is a mount we do not own: never remove or recreate
// the directory itself, only clear the entries inside it.
mkdirSync(outputDir, { recursive: true });
for (const entry of readdirSync(outputDir)) {
  rmSync(join(outputDir, entry), { recursive: true, force: true });
}

for (const part of ['game', 'screenshots']) {
  const source = join(repoRoot, part);
  if (!existsSync(source)) {
    throw new Error(`main.ts: ${part}/ is missing beside main.ts`);
  }
  cpSync(source, join(outputDir, part), { recursive: true });
}

// The scorer's caps for this bounty: the text cap shapes the dossier
// bytes; the screenshot caps refuse an entry the gate would refuse.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('Pasang Surut: game/, screenshots/ and dossier.json written to ' + outputDir);
