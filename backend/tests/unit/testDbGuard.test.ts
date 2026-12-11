import { describe, expect, it } from 'vitest';
import { assertTestDatabaseUrl } from '../setup';

describe('assertTestDatabaseUrl safeguard', () => {
  it('allows database names ending with _test in test mode', () => {
    expect(() =>
      assertTestDatabaseUrl('postgresql://eventora_app:pass@localhost:5432/eventora_test?schema=public')
    ).not.toThrow();
  });

  it('rejects development or production database names', () => {
    expect(() =>
      assertTestDatabaseUrl('postgresql://eventora_app:pass@localhost:5432/eventora_dev?schema=public')
    ).toThrow(/Refusing to run tests against non-test database/);
  });
});
