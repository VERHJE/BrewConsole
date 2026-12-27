// Maakt het publicatiepakket voor Netlify (uploaden als zip): een verse build in een lege map, en een zip met de versie in de naam,
// bijvoorbeeld brewconsole-5fe5c3d.zip. Review 28 nov 2026, O4: er stonden meerdere zips met dezelfde naam in omloop en de
// verkeerde werd geüpload. Met de versie in de naam zie je meteen welke je hebt; na het uploaden staat dezelfde versie bij Inzicht, Over deze app.
// Gebruik: node scripts/maak-zip.mjs [uitvoermap]   (standaard: de map van de repo)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.resolve(process.argv[2] ?? ROOT);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'brewconsole-zip-'));
try {
  // Altijd in een lege map bouwen: een oude dist/ hield eerder verouderde bestanden vast (bouwbesluiten, 15 nov).
  execFileSync(process.execPath, [path.join(ROOT, 'scripts/build-app3.mjs'), tmp, '--root'], { stdio: 'pipe' });
  const version = /const VERSION = '([0-9a-f]{12})'/.exec(fs.readFileSync(path.join(tmp, 'sw.js'), 'utf8'))?.[1];
  if (!version) throw new Error('geen versie gevonden in sw.js');
  const zip = path.join(outDir, `brewconsole-${version.slice(0, 7)}.zip`);
  fs.mkdirSync(outDir, { recursive: true });
  fs.rmSync(zip, { force: true });
  execFileSync('zip', ['-qr', zip, '.'], { cwd: tmp, stdio: 'pipe' });
  console.log(`${zip}\nversie ${version.slice(0, 7)} (in de app: Inzicht, Over deze app)`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
