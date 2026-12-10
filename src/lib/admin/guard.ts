import 'server-only';

import { getCurrentAccount } from '@/lib/supabase/account';
import { canAccessAdmin } from '@/lib/security/role-capabilities';

type AccountData = NonNullable<Awaited<ReturnType<typeof getCurrentAccount>>>;

export type AdminAccount = AccountData & {
  user: NonNullable<AccountData['user']>;
  profile: NonNullable<AccountData['profile']>;
};

export type AdminGuardResult =
  | { allowed: true; account: AdminAccount }
  | { allowed: false; status: 401 | 403; message: 'Access denied' };

/** Must be called independently in every Server Action, Route Handler and admin data loader. */
export async function requireAdminAccount(): Promise<AdminGuardResult> {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile) {
    return { allowed: false, status: 401, message: 'Access denied' };
  }
  if (!canAccessAdmin({ authenticated: true, emailConfirmed: Boolean(account.user.email_confirmed_at), suspended: account.profile.suspended, isAdmin: account.profile.is_admin, verificationStatus: account.profile.verification_status })) {
    return { allowed: false, status: 403, message: 'Access denied' };
  }
  return { allowed: true, account: account as AdminAccount };
}
