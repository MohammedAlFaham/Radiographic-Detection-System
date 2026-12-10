import test from 'node:test';
import assert from 'node:assert/strict';
import { isSafeXrayDimensions } from './image-validation.ts';

test('accepts positive integral decoded image dimensions without inventing a pixel ceiling', () => {
  assert.equal(isSafeXrayDimensions(1024, 1024), true);
  assert.equal(isSafeXrayDimensions(8000, 5000), true);
  assert.equal(isSafeXrayDimensions(12000, 9000), true);
});

test('rejects zero, negative, non-integer and non-finite dimensions', () => {
  assert.equal(isSafeXrayDimensions(0, 1024), false);
  assert.equal(isSafeXrayDimensions(-1, 1024), false);
  assert.equal(isSafeXrayDimensions(1024.5, 1024), false);
  assert.equal(isSafeXrayDimensions(Number.NaN, 1024), false);
  assert.equal(isSafeXrayDimensions(Number.POSITIVE_INFINITY, 1024), false);
});
