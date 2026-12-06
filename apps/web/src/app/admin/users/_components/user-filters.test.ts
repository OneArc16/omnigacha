import assert from 'node:assert/strict';
import { test } from 'vitest';
import { buildUserFilterQuery, DEFAULT_USER_FILTERS } from './user-filters';

test('default filters add no query', () => {
  assert.equal(buildUserFilterQuery(DEFAULT_USER_FILTERS), '');
});

test('role filter maps to the role param', () => {
  assert.equal(buildUserFilterQuery({ role: 'ADMIN', status: 'ALL' }), 'role=ADMIN');
});

test('status filter maps to the isActive param', () => {
  assert.equal(buildUserFilterQuery({ role: 'ALL', status: 'ACTIVE' }), 'isActive=true');
  assert.equal(
    buildUserFilterQuery({ role: 'ALL', status: 'INACTIVE' }),
    'isActive=false',
  );
});

test('role and status filters combine', () => {
  assert.equal(
    buildUserFilterQuery({ role: 'USER', status: 'INACTIVE' }),
    'role=USER&isActive=false',
  );
});
