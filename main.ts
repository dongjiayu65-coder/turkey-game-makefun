// GOBBLE GETAWAY — hand-in program for the make.fun turkey-run-game-01 bounty.
//
// The game itself is the static site in game/ (open game/index.html in any
// desktop browser, no build step, no network). This program's only job is to
// hand it in the way the bounty expects: copy game/ and screenshots/ into the
// output directory and write a dossier.json describing them, using the
// vendored make.fun library in vendor/ (kept byte for byte as the kit ships
// it, because the scorer rebuilds the dossier with its own copy and compares).
//
// Run it the way the grader does, or locally with an override:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// With no override it writes to /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps below mirror the scorer's gate, so a local run fails the same way
// the real one would instead of handing in something the gate refuses.
const GATE_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn() {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shotsDir = join(repoRoot, 'screenshots');
  if (existsSync(shotsDir)) {
    cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });
  }
  const dossier = buildDossier(outputDir, GATE_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

handIn();
