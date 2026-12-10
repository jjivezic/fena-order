import { execFileSync } from 'node:child_process';
import path from 'node:path';
import 'dotenv/config';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5433/fena_test?schema=public';

/**
 * Pushes the current Prisma schema into the dedicated test database.
 * `--force-reset` guarantees every test run starts from a known schema.
 */
export default function globalSetup(): void {
  if (process.env.VITEST_SKIP_DB_SETUP === '1') return;

  const serverRoot = path.resolve(__dirname, '..');

  execFileSync(
    'npx',
    ['prisma', 'db', 'push', '--force-reset', '--skip-generate', '--schema', 'prisma/schema.prisma'],
    {
      cwd: serverRoot,
      env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
      stdio: 'inherit',
    },
  );
}
