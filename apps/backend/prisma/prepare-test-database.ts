import 'dotenv/config';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Client } from 'pg';

const sourceUrlValue = process.env.DATABASE_URL;
if (!sourceUrlValue) throw new Error('DATABASE_URL must be configured before preparing the test database.');

const sourceUrl = new URL(sourceUrlValue);
if (sourceUrl.protocol !== 'postgresql:' || sourceUrl.pathname !== '/conference_platform') {
  throw new Error('Test setup only accepts the conference_platform PostgreSQL development URL.');
}

const testUrl = new URL(sourceUrl);
testUrl.pathname = '/conference_platform_test';
const adminUrl = new URL(sourceUrl);
adminUrl.pathname = '/postgres';

async function ensureTestDatabase(): Promise<void> {
  const adminClient = new Client({ connectionString: adminUrl.toString() });
  await adminClient.connect();
  try {
    const existing = await adminClient.query<{ exists: boolean }>(
      'SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = $1) AS exists',
      ['conference_platform_test'],
    );
    if (!existing.rows[0]?.exists) {
      await adminClient.query('CREATE DATABASE conference_platform_test');
      console.info('Created dedicated conference_platform_test database.');
    } else {
      console.info('Dedicated conference_platform_test database already exists.');
    }
  } finally {
    await adminClient.end();
  }
}

async function persistTestUrl(): Promise<void> {
  const envPath = resolve('.env');
  const priorContent = await readFile(envPath, 'utf8').catch((error: unknown) => {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') return '';
    throw error;
  });
  const withoutTestUrl = priorContent
    .split(/\r?\n/)
    .filter((line) => !/^\s*TEST_DATABASE_URL\s*=/.test(line));
  while (withoutTestUrl.length && withoutTestUrl.at(-1) === '') withoutTestUrl.pop();
  withoutTestUrl.push(`TEST_DATABASE_URL="${testUrl.toString()}"`);
  await writeFile(envPath, `${withoutTestUrl.join('\n')}\n`, 'utf8');
}

async function main(): Promise<void> {
  await ensureTestDatabase();
  await persistTestUrl();

  const prismaCli = resolve('node_modules/prisma/build/index.js');
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
    stdio: 'inherit',
  });
  console.info('Dedicated test database migrations are up to date.');
}

main().catch((error: unknown) => {
  const errorCode = error && typeof error === 'object' && 'code' in error ? String(error.code) : 'unknown';
  console.error(`Test database setup failed (code: ${errorCode}). Development database was not used for test cleanup.`);
  process.exitCode = 1;
});
