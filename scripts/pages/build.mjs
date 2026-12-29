import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const base = process.env.PUBLIC_PAGES_BASE ?? '/double-marker';
const site = process.env.PUBLIC_SITE_URL ?? 'https://denispopkov.github.io';
const release =
  process.env.PUBLIC_RELEASE ?? 'https://github.com/DenisPopkov/double-marker/releases/download/school-500';
if (
  !/^\/[\w.-]+$/.test(base) ||
  !/^https:\/\/[\w.-]+$/.test(site) ||
  !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/releases\/download\/[\w.-]+$/.test(release)
)
  throw Error('Проверьте адреса публикации');
const env = {
  ...process.env,
  PUBLIC_SITE_URL: site,
  PUBLIC_PAGES_BASE: base,
  PUBLIC_RELEASE: release,
  SEARCH_INDEXABLE: 'false',
  ASTRO_TELEMETRY_DISABLED: '1',
};
const packed = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/pages/compact.ts'], {
  env,
  stdio: 'inherit',
});
if (packed.status !== 0) process.exit(packed.status ?? 1);
env.PUBLIC_PDF_SIZES = readFileSync('.work/pages-bytes.json', 'utf8');
for (const args of [
  [resolve('node_modules/astro/bin/astro.mjs'), 'build'],
  ['--import', 'tsx', 'scripts/pages/export.ts'],
]) {
  const p = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
  if (p.status !== 0) process.exit(p.status ?? 1);
}
