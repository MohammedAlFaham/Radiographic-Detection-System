import test from 'node:test';
import assert from 'node:assert/strict';
import { notificationMessageKey, safeNotificationHref } from './types.ts';

test('notification discussion links resolve to the actual feed card anchor', () => {
  const id = '123e4567-e89b-42d3-a456-426614174000';
  assert.equal(safeNotificationHref(`/portal/discussions/${id}`), `/portal/discussions#${id}`);
});

test('notification links allow the reports page', () => {
  assert.equal(safeNotificationHref('/portal/my-reports'), '/portal/my-reports');
});

test('notification links reject external and unexpected paths', () => {
  assert.equal(safeNotificationHref('https://example.com'), '/portal/notifications');
  assert.equal(safeNotificationHref('//example.com'), '/portal/notifications');
  assert.equal(safeNotificationHref('/admin'), '/portal/notifications');
});

test('all database notification event types have a message key', () => {
  for (const type of ['comment_on_post', 'reply_to_comment', 'post_confirmation', 'high_risk_blind_spot', 'error_report_status', 'important_model_limitation'] as const) {
    assert.match(notificationMessageKey(type), /^notifications\.message\./);
  }
});
