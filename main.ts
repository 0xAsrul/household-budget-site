// HomeLedger — hand-in program for the make.fun household budget bounty.
//
// What this program does, in plain terms: the site itself is the static
// bundle under app/ (plain HTML, CSS and JavaScript, no build step, nothing
// loaded over the network). This program is only the courier. It copies
// app/ and screenshots/ from beside this file into the output directory
// (MAKEFUN_OUTPUT_DIR when set, /output otherwise) and then asks the
// vendored make.fun library to summarise that output into dossier.json,
// the one file the judge reads. vendor/makefun-frontend.ts stays exactly
// as the kit handed it out, because the scorer rebuilds the dossier with
// its own copy and compares the two byte for byte.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, mirrored so a bad hand-in fails here first:
// the dossier text is capped, screenshots are few and small, and app/
// stays well under the file-count and byte ceilings.
const DOSSIER_RULES = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216
};

function copyInto(sourceName, targetName) {
  const from = join(repoDir, sourceName);
  const to = join(outputDir, targetName);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

// A short manifest of what was handed in, printed for the maker's log and
// checked against the shape the scorer expects before the dossier is built:
// the app must have its entry page, and the screenshots must be 3 or 4
// images, each small enough to pass the gate.
function describeHandIn() {
  const appDir = join(repoDir, 'app');
  if (!existsSync(join(appDir, 'index.html'))) {
    throw new Error('app/index.html is missing: the site has no entry page');
  }
  const shots = readdirSync(join(repoDir, 'screenshots'))
    .filter(name => /\.(png|jpe?g)$/i.test(name))
    .sort();
  if (shots.length < 3 || shots.length > DOSSIER_RULES.screenshots.max) {
    throw new Error('screenshots/ must hold 3 or 4 images, found ' + shots.length);
  }
  for (const name of shots) {
    const bytes = statSync(join(repoDir, 'screenshots', name)).size;
    if (bytes > DOSSIER_RULES.screenshots.max_bytes) {
      throw new Error('screenshot ' + name + ' is ' + bytes + ' bytes, over the cap');
    }
  }
  return shots;
}

mkdirSync(outputDir, { recursive: true });
const handedIn = describeHandIn();
copyInto('app', 'app');
copyInto('screenshots', 'screenshots');

const dossier = buildDossier(outputDir, DOSSIER_RULES);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('HomeLedger handed in: ' + handedIn.length + ' screenshots (' + handedIn.join(', ') + '), dossier ' + dossier.length + ' bytes');
