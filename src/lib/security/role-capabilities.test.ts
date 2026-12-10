import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessAdmin,
  canAccessPortal,
  canSubmitDoctorReview,
  canViewModelPerformance,
  type AccountSecurityState,
} from './role-capabilities.ts';

const account = (overrides: Partial<AccountSecurityState> = {}): AccountSecurityState => ({
  authenticated: true,
  emailConfirmed: true,
  suspended: false,
  isAdmin: false,
  verificationStatus: 'unverified',
  ...overrides,
});

test('visitor is denied all protected capabilities', () => {
  const state = account({ authenticated: false, emailConfirmed: false });
  assert.equal(canAccessPortal(state), false);
  assert.equal(canAccessAdmin(state), false);
  assert.equal(canSubmitDoctorReview(state), false);
  assert.equal(canViewModelPerformance(state), false);
});

test('email-unverified user is denied despite stale role flags', () => {
  const state = account({ emailConfirmed: false, isAdmin: true, verificationStatus: 'verified_doctor' });
  assert.equal(canAccessPortal(state), false);
  assert.equal(canAccessAdmin(state), false);
  assert.equal(canSubmitDoctorReview(state), false);
  assert.equal(canViewModelPerformance(state), false);
});

test('verified nurse has portal access but not review or metrics permission', () => {
  const state = account({ verificationStatus: 'verified_nurse' });
  assert.equal(canAccessPortal(state), true);
  assert.equal(canAccessAdmin(state), false);
  assert.equal(canSubmitDoctorReview(state), false);
  assert.equal(canViewModelPerformance(state), false);
});

test('verified doctor can submit counted reviews and view performance, but not admin', () => {
  const state = account({ verificationStatus: 'verified_doctor' });
  assert.equal(canAccessPortal(state), true);
  assert.equal(canAccessAdmin(state), false);
  assert.equal(canSubmitDoctorReview(state), true);
  assert.equal(canViewModelPerformance(state), true);
});

test('admin can access admin and aggregate metrics, but not doctor-only review or portal', () => {
  const state = account({ isAdmin: true });
  assert.equal(canAccessAdmin(state), true);
  assert.equal(canAccessPortal(state), false);
  assert.equal(canSubmitDoctorReview(state), false);
  assert.equal(canViewModelPerformance(state), true);
});

test('suspension overrides all role capabilities', () => {
  for (const state of [
    account({ suspended: true }),
    account({ suspended: true, verificationStatus: 'verified_nurse' }),
    account({ suspended: true, verificationStatus: 'verified_doctor' }),
    account({ suspended: true, isAdmin: true }),
  ]) {
    assert.equal(canAccessPortal(state), false);
    assert.equal(canAccessAdmin(state), false);
    assert.equal(canSubmitDoctorReview(state), false);
    assert.equal(canViewModelPerformance(state), false);
  }
});
