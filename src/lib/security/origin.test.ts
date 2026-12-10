import test from 'node:test';
import assert from 'node:assert/strict';
import { isSameOriginWrite } from './origin.ts';

const expected = 'https://neuroforge.example';
test('accepts exact same-origin Origin header', () => {
  assert.equal(isSameOriginWrite(expected, null, expected), true);
  assert.equal(isSameOriginWrite('https://neuroforge.example:443', null, expected), true);
});
test('rejects cross-origin, malformed and null Origin headers', () => {
  assert.equal(isSameOriginWrite('https://evil.example', 'same-origin', expected), false);
  assert.equal(isSameOriginWrite('null', 'same-origin', expected), false);
  assert.equal(isSameOriginWrite('not a URL', null, expected), false);
});
test('only uses Fetch Metadata fallback when Origin is absent and request is same-origin', () => {
  assert.equal(isSameOriginWrite(null, 'same-origin', expected), true);
  assert.equal(isSameOriginWrite(null, 'same-site', expected), false);
  assert.equal(isSameOriginWrite(null, 'cross-site', expected), false);
  assert.equal(isSameOriginWrite(null, null, expected), false);
});
