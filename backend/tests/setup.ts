import path from 'node:path';
import dotenv from 'dotenv';

process.env.NODE_ENV = 'test';
dotenv.config({ path: path.resolve(process.cwd(), '.env.test') });

process.env.JWT_SECRET ??= 'test-only-jwt-secret-key-at-least-32-chars';
process.env.JWT_EXPIRES_IN ??= '1d';
process.env.CORS_ORIGIN ??= 'http://localhost:5173';

/**
 * Safety guard: prevents integration tests from accidentally connecting to or
 * wiping a development or production database.
 */
export function assertTestDatabaseUrl(databaseUrl?: string): void {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Test helper invoked outside NODE_ENV=test');
  }
  if (!databaseUrl) {
    return;
  }
  const parsed = new URL(databaseUrl);
  const dbName = parsed.pathname.replace(/^\//, '');
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `Refusing to run tests against non-test database "${dbName}". Database name must end with "_test".`
    );
  }
}

assertTestDatabaseUrl(process.env.DATABASE_URL);
