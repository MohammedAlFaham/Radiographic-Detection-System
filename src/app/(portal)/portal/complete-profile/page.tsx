import { redirect } from 'next/navigation';
import { ProfileCompletion } from '@/components/profile/ProfileCompletion';
import { getAvatarImageUrl, getCurrentAccount } from '@/lib/supabase/account';

export default async function CompleteProfilePage() {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile) redirect('/login');
  const [{ data: privateProfile }, avatarUrl] = await Promise.all([
    account.supabase.from('profile_private').select('phone').eq('id', account.user.id).maybeSingle(),
    getAvatarImageUrl(account.profile.avatar_path),
  ]);
  return <ProfileCompletion profile={account.profile} email={account.user.email ?? ''} phone={privateProfile?.phone ?? ''} avatarUrl={avatarUrl} />;
}
