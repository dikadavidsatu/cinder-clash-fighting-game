// main.ts — Cinder Clash's hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into the grader's
// /output directory (or $MAKEFUN_OUTPUT_DIR when run locally) and writes
// /output/dossier.json with buildDossier from the vendored make.fun library.
// The grader runs it twice and both runs must write identical bytes, so the
// copy is sorted and deterministic: no timestamps, no random order.
//
// Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text capped at 160 KiB, game/ at 993 entries
// and 48 MiB, screenshots at 4 files of 256 KiB each. buildDossier refuses
// anything over them; the checks below print every reason, not just the first.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: DOSSIER_MAX_IMAGES, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
};

function copySorted(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  for (const name of readdirSync(src).sort()) {
    const from = join(src, name);
    const to = join(dst, name);
    if (statSync(from).isDirectory()) copySorted(from, to);
    else cpSync(from, to);
  }
}

function countEntries(dir: string): number {
  let total = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    total += 1;
    if (statSync(p).isDirectory()) total += countEntries(p);
  }
  return total;
}

mkdirSync(outDir, { recursive: true });
copySorted(join(repoRoot, 'game'), join(outDir, 'game'));
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  copySorted(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));
}

const entries = countEntries(join(outDir, 'game'));
if (entries > caps.game_max_files) {
  console.error(`main.ts: game/ holds ${entries} entries (max ${caps.game_max_files})`);
  process.exit(1);
}

try {
  const dossier = buildDossier(outDir, caps);
  // Determinism: rebuild in memory and refuse to ship a dossier that is
  // not byte-stable across runs.
  const dossierAgain = buildDossier(outDir, caps);
  if (!Buffer.from(dossier).equals(Buffer.from(dossierAgain))) {
    console.error('main.ts: dossier.json is not deterministic across builds');
    process.exit(1);
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  if (Buffer.byteLength(dossier, 'utf8') > DOSSIER_MAX_BYTES) {
    console.error(`main.ts: dossier.json is over ${DOSSIER_MAX_BYTES} bytes`);
    process.exit(1);
  }
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
