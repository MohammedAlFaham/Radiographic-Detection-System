import type { ReactNode } from 'react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { getCurrentAccount } from '@/lib/supabase/account';

export default async function PublicRouteLayout({ children }: { children: ReactNode }) {
  const account = await getCurrentAccount();
  const publicUser = account?.profile && !account.profile.suspended
    ? { fullName: account.profile.full_name, isAdmin: account.profile.is_admin }
    : null;
  return <PublicLayout user={publicUser}>{children}</PublicLayout>;
}
