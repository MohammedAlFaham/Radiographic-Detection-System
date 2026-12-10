import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { getAvatarImageUrl, getCurrentAccount } from '@/lib/supabase/account';

export default async function DoctorsPortalLayout({ children }: { children: ReactNode }) {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile) redirect('/login?next=%2Fportal');
  if (account.profile.suspended) {
    await account.supabase.auth.signOut();
    redirect('/login?error=suspended');
  }
  if (account.profile.is_admin) redirect('/admin');

  const avatarUrl = getAvatarImageUrl(account.profile.avatar_path);
  const { count } = await account.supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', account.user.id)
    .eq('is_read', false);
  return <PortalLayout account={{ profile: account.profile, avatarUrl, initialUnreadCount: count ?? 0 }}>{children}</PortalLayout>;
}
