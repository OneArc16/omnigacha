import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
  ADMIN_SECTIONS,
  RECENT_CHANGE_SECTIONS,
  resolveActiveAdminHref,
} from './admin-sections';

test('admin sections expose unique routes under /admin', () => {
  const hrefs = ADMIN_SECTIONS.map((section) => section.href);

  assert.equal(new Set(hrefs).size, hrefs.length);
  assert.ok(hrefs.every((href) => href === '/admin' || href.startsWith('/admin/')));
});

test('resolveActiveAdminHref marks the summary only on the exact /admin route', () => {
  assert.equal(resolveActiveAdminHref('/admin'), '/admin');
  assert.equal(resolveActiveAdminHref('/admin/unknown'), null);
});

test('resolveActiveAdminHref matches a section and its nested routes', () => {
  assert.equal(resolveActiveAdminHref('/admin/users'), '/admin/users');
  assert.equal(
    resolveActiveAdminHref('/admin/catalog/characters/12'),
    '/admin/catalog/characters',
  );
});

test('resolveActiveAdminHref ignores routes outside admin', () => {
  assert.equal(resolveActiveAdminHref('/'), null);
  assert.equal(resolveActiveAdminHref('/simulator'), null);
});

test('each recent change kind opens the admin section that edits it', () => {
  assert.equal(RECENT_CHANGE_SECTIONS.USER.href, '/admin/users');
  assert.equal(RECENT_CHANGE_SECTIONS.CHARACTER.href, '/admin/catalog/characters');
  assert.equal(RECENT_CHANGE_SECTIONS.LIGHT_CONE.href, '/admin/catalog/light-cones');
  assert.equal(RECENT_CHANGE_SECTIONS.ARTIFACT.href, '/admin/catalog/artifacts');
  assert.equal(RECENT_CHANGE_SECTIONS.ORNAMENT.href, '/admin/catalog/ornaments');
});
