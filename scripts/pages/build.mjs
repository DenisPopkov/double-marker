import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const base = process.env.PUBLIC_PAGES_BASE ?? '/double-marker';
const site = process.env.PUBLIC_SITE_URL ?? 'https://denispopkov.github.io';
const repository = 'https://github.com/DenisPopkov/double-marker/releases/download/';
const release = process.env.PUBLIC_RELEASE ?? repository + 'school-500';
const workbooks =
  process.env.PUBLIC_WORKBOOKS ??
  (release === repository + 'school-500' ? repository + 'workbooks-3' : release);
const volumes = process.env.PUBLIC_VOLUMES ?? workbooks;
const studies =
  process.env.PUBLIC_STUDIES ?? (release === repository + 'school-500' ? repository + 'practice-400' : release);
const assetRoot = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/releases\/download\/[\w.-]+$/;
if (
  !/^\/[\w.-]+$/.test(base) ||
  !/^https:\/\/[\w.-]+$/.test(site) ||
  !assetRoot.test(release) ||
  !assetRoot.test(volumes) ||
  !assetRoot.test(workbooks) ||
  !assetRoot.test(studies)
)
  throw Error('Проверьте адреса публикации');
const env = {
  ...process.env,
  PUBLIC_SITE_URL: site,
  PUBLIC_PAGES_BASE: base,
  PUBLIC_RELEASE: release,
  PUBLIC_VOLUMES: volumes,
  PUBLIC_WORKBOOKS: workbooks,
  PUBLIC_STUDIES: studies,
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
