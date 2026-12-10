export type AccountSecurityState = {
  authenticated: boolean;
  emailConfirmed: boolean;
  suspended: boolean;
  isAdmin: boolean;
  verificationStatus: 'unverified' | 'verified_doctor' | 'verified_nurse';
};

export function isActiveAccount(state: AccountSecurityState): boolean {
  return state.authenticated && state.emailConfirmed && !state.suspended;
}

export function canAccessAdmin(state: AccountSecurityState): boolean {
  return isActiveAccount(state) && state.isAdmin;
}

export function canAccessPortal(state: AccountSecurityState): boolean {
  return isActiveAccount(state) && !state.isAdmin;
}

export function canSubmitDoctorReview(state: AccountSecurityState): boolean {
  return isActiveAccount(state) && !state.isAdmin && state.verificationStatus === 'verified_doctor';
}

export function canViewModelPerformance(state: AccountSecurityState): boolean {
  return isActiveAccount(state) && (state.isAdmin || state.verificationStatus === 'verified_doctor');
}
