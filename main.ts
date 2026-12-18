// Ember & Tide — hand-in program (Node 22, standard library only).
// The game itself is the static site under game/ (open game/index.html in a
// desktop browser, or run `node serve.ts` and visit http://localhost:8080).
// This program copies game/ and screenshots/ beside this file into /output
// (MAKEFUN_OUTPUT_DIR stands in outside the grader) and writes the dossier
// the judge reads, using the kit's vendored buildDossier unchanged.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's own caps: dossier text, screenshot count/size, and the size of
// the whole game/ tree that shares /output's entry budget.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Fail loudly here rather than at the gate if the hand-in is incomplete:
// the judge needs the cover screenshot first and 3-4 shots in total.
const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`expected 3-4 screenshots, found ${shots.length}: ${shots.join(', ')}`);
}
if (!existsSync(join(out, 'game', 'index.html'))) {
  throw new Error('game/index.html missing from the hand-in');
}

const dossier = buildDossier(out, caps);
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(
  `Ember & Tide handed in: dossier.json ${Buffer.byteLength(dossier)} bytes, `
  + `${shots.length} screenshots, cover ${shots[0]}`,
);
