// Optional read-only check of the former local studio. This script cannot
// schedule work, send messages or start services. The library does not use it.
import { readFileSync, existsSync } from 'node:fs';
import { parseEnv } from 'node:util';
import pg from 'pg';
const env = { ...(existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {}), ...process.env };
const quiet =
  (!env.MARKETING_OWNER_RELEASE || env.MARKETING_OWNER_RELEASE === 'locked') &&
  ['MARKETING_SCHEDULER', 'MARKETING_SOCIAL', 'MARKETING_DISCOVERY', 'MARKETING_COURSE'].every(
    (k) => !env[k] || env[k] === 'false',
  ) &&
  [
    'MARKETING_APPROVED_FEEDS',
    'MARKETING_VK_GROUP_ID',
    'MARKETING_VK_TOKEN',
    'MARKETING_MAX_CHANNEL_ID',
    'MARKETING_MAX_TOKEN',
    'COURSE_SMTP_HOST',
    'COURSE_SMTP_USER',
    'COURSE_SMTP_PASSWORD',
    'COURSE_FROM',
  ].every((k) => !env[k]);
if (!env.DATABASE_URL) {
  console.info({ ok: quiet, quiet, archive: 'Локальная база не настроена' });
  if (!quiet) process.exitCode = 1;
} else {
  const url = new URL(env.DATABASE_URL);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    url.search ||
    url.hash
  )
    throw Error('Проверка возможна только с локальной базой.');
  const client = new pg.Client({
    connectionString: url.href,
    connectionTimeoutMillis: 4000,
    statement_timeout: 5000,
    options: '-c default_transaction_read_only=on',
  });
  try {
    await client.connect();
    const result =
      await client.query(`SELECT mode='REVIEW' AS review,state='stopped' AS stopped, first_day IS NULL AS undated,
      last_cycle_at IS NULL AS "neverPolled", NOT newsletter_ready AS "courseOff",
      (SELECT count(*)::int FROM studio_assets) AS assets,
      (SELECT count(*)::int FROM studio_channels WHERE owner_fingerprint IS NOT NULL OR approved_at IS NOT NULL OR auto_allowed) AS approvals,
      (SELECT count(*)::int FROM studio_sources WHERE enabled OR last_checked IS NOT NULL) AS sources,
      (SELECT count(*)::int FROM studio_jobs) AS jobs,
      (SELECT count(*)::int FROM studio_publications WHERE attempts>0 OR state IN ('approved','sending','published','error','uncertain','blocked') OR remote_id IS NOT NULL) AS posts,
      (SELECT count(*)::int FROM studio_letters WHERE attempts>0 OR state IN ('sending','sent','error','uncertain') OR sent_at IS NOT NULL) AS letters,
      (SELECT count(*)::int FROM studio_opportunities WHERE stage IN ('submitted','published') OR receipt_link IS NOT NULL) AS submissions
      FROM studio_state WHERE singleton`);
    const facts = result.rows[0];
    const ok =
      quiet &&
      facts.review &&
      facts.stopped &&
      facts.undated &&
      facts.neverPolled &&
      facts.courseOff &&
      [facts.approvals, facts.sources, facts.jobs, facts.posts, facts.letters, facts.submissions].every(
        (n) => n === 0,
      );
    console.info('Локальная проверка', { ok, quiet, ...facts });
    if (!ok) process.exitCode = 1;
  } catch {
    console.error('Не удалось прочитать состояние прежней студии. Сайт работает независимо от базы.');
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}
