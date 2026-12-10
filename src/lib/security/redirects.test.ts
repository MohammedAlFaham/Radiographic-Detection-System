import test from 'node:test';
import assert from 'node:assert/strict';
import { safeInternalPath, trustedSiteOrigin } from './redirects.ts';

test('allows intended portal and recovery destinations', () => {
  assert.equal(safeInternalPath('/portal'), '/portal');
  assert.equal(safeInternalPath('/portal/complete-profile'), '/portal/complete-profile');
  assert.equal(safeInternalPath('/portal/profile?emailChange=sent'), '/portal/profile?emailChange=sent');
  assert.equal(safeInternalPath('/reset-password'), '/reset-password');
});

test('rejects absolute, protocol-relative, encoded and traversal destinations', () => {
  for (const value of [
    'https://evil.example', '//evil.example', '/\\evil.example', '/%2f%2fevil.example',
    '/portal/%2e%2e/admin', '/admin', 'javascript:alert(1)', '/portal/%5c%5cevil.example',
  ]) assert.equal(safeInternalPath(value), '/portal', value);
});

test('rejects control characters and overlong destination strings', () => {
  assert.equal(safeInternalPath('/portal\r\nLocation: https://evil.example'), '/portal');
  assert.equal(safeInternalPath('/portal/' + 'a'.repeat(1100)), '/portal');
});

test('site URL allows HTTPS and local HTTP only', () => {
  assert.equal(trustedSiteOrigin('https://neuroforge.example'), 'https://neuroforge.example');
  assert.equal(trustedSiteOrigin('http://localhost:3000'), 'http://localhost:3000');
  assert.equal(trustedSiteOrigin(null, 'neuroforge-git-main-team.vercel.app'), 'https://neuroforge-git-main-team.vercel.app');
  assert.throws(() => trustedSiteOrigin('http://neuroforge.example'));
  assert.throws(() => trustedSiteOrigin('https://neuroforge.example/path'));
  assert.throws(() => trustedSiteOrigin('https://user:pass@neuroforge.example'));
});
