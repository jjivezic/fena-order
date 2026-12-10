// Runs inside every test worker before test files are imported.
import 'dotenv/config';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5433/fena_test?schema=public';
process.env.LOG_LEVEL = 'silent';
