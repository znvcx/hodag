// Tient src/changelog.json, la source unique des nouveautés : l'application la lit, CHANGELOG.md et les notes de publication en sont tirés.
//   node scripts/changelog.mjs "Résumé simple du changement"   à chaque modification
//   node scripts/changelog.mjs --release 1.7.0                 à la publication (numérote ici et dans package.json)
//   node scripts/changelog.mjs --notes 1.7.0                   écrit les notes à coller sur GitHub, avec les empreintes de dist/
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url));
const SOURCE = at('src/changelog.json');
const PAGE = at('CHANGELOG.md');
const today = () => new Date().toLocaleDateString('sv-SE');
const list = (r) => r.changes.map((c) => `- ${c}`).join('\n');

/** Ajoute un résumé aux nouveautés pas encore publiées (version null, en tête). */
export function addEntry(releases, text, date = today()) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.startsWith('--')) throw new Error('Donne un résumé : node scripts/changelog.mjs "Ce que l’utilisateur va voir"');
  const pending = releases[0]?.version === null ? releases[0] : null;
  if (!pending) return [{ version: null, date, changes: [clean] }, ...releases];
  const changes = pending.changes.includes(clean) ? pending.changes : [clean, ...pending.changes];
  return [{ ...pending, date, changes }, ...releases.slice(1)];
}

function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

/** Donne un numéro aux nouveautés en attente. */
export function release(releases, version, date = today()) {
  if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) throw new Error('Version attendue au format X.Y.Z.');
  const latest = releases.find((r) => r.version)?.version ?? null;
  if (latest === version) return releases;
  if (releases.some((r) => r.version === version)) throw new Error(`La version ${version} est déjà publiée et n'est pas la dernière (${latest}).`);
  if (latest && compareVersions(version, latest) <= 0) throw new Error(`La version ${version} doit être supérieure à la dernière publiée (${latest}).`);
  if (releases[0]?.version !== null) throw new Error('Aucune nouveauté en attente : rien à publier.');
  return [{ ...releases[0], version, date }, ...releases.slice(1)];
}

/** La page lue sur GitHub. */
export const page = (releases) => `# Nouveautés\n\n<!-- Généré par scripts/changelog.mjs depuis src/changelog.json : ne pas modifier ici. -->\n\n${
  releases.map((r) => `## ${r.version ? `Version ${r.version} (${r.date})` : 'À venir'}\n\n${list(r)}\n`).join('\n')}`;

export function notes(releases, version, sums) {
  const found = releases.find((r) => r.version === version);
  if (!found) throw new Error(`La version ${version} n'est pas dans le journal.`);
  return `## Nouveautés\n\n${list(found)}\n\n## Installer\n\nTélécharge \`Hodag-installation.exe\` et lance-le, par-dessus l'ancienne version si tu en as une. L'application n'est pas signée : si Windows affiche un avertissement, clique sur « Informations complémentaires », puis « Exécuter quand même ».\n\nEmpreintes SHA-256 :\n\n\`\`\`\n${sums}\n\`\`\`\n`;
}

function save(releases) {
  fs.writeFileSync(SOURCE, `${JSON.stringify(releases, null, 2)}\n`);
  fs.writeFileSync(PAGE, page(releases));
}

function verifyExecutable(file, targetVersion, pkgMtimeMs) {
  const stat = fs.statSync(file);
  if (stat.mtimeMs < pkgMtimeMs) {
    throw new Error(`${path.basename(file)} est plus ancien que package.json : relance npm run build.`);
  }
  if (process.platform === 'win32') {
    const escaped = file.replaceAll("'", "''");
    const out = execSync(`powershell -NoProfile -Command "(Get-Item -LiteralPath '${escaped}').VersionInfo.ProductVersion"`, { encoding: 'utf8' }).trim();
    if (out && out !== targetVersion && !out.startsWith(`${targetVersion}.`)) {
      throw new Error(`${path.basename(file)} est en version ${out}, attendu ${targetVersion}.`);
    }
  }
}

function main([first, second]) {
  const releases = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
  if (first === '--notes') {
    const pkgPath = at('package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (pkg.version !== second) throw new Error(`package.json est en version ${pkg.version}, attendu ${second}.`);
    const pkgMtimeMs = fs.statSync(pkgPath).mtimeMs;
    const sums = ['Hodag-installation.exe', 'Hodag-portable.exe'].map((f) => {
      const full = at(`dist/${f}`);
      verifyExecutable(full, second, pkgMtimeMs);
      return `${createHash('sha256').update(fs.readFileSync(full)).digest('hex')}  ${f}`;
    });
    process.stdout.write(notes(releases, second, sums.join('\n')));
  } else if (first === '--release') {
    const next = release(releases, second);
    // Numéro déjà contrôlé par release(). npm met à jour package.json et package-lock.json ensemble.
    execSync(`npm version ${second} --no-git-tag-version --allow-same-version`, { cwd: at('.'), stdio: 'ignore' });
    save(next);
  } else save(first === '--page' ? releases : addEntry(releases, first));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
}
