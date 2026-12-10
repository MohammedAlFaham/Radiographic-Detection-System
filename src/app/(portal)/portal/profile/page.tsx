import { redirect } from 'next/navigation';
import { ProfileEditor } from '@/components/profile/ProfileEditor';
import { getAvatarImageUrl, getCurrentAccount } from '@/lib/supabase/account';

export default async function ProfilePage() {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile) redirect('/login');
  const [{ data: privateProfile }, avatarUrl] = await Promise.all([
    account.supabase.from('profile_private').select('phone').eq('id', account.user.id).maybeSingle(),
    getAvatarImageUrl(account.profile.avatar_path),
  ]);
  return <ProfileEditor profile={account.profile} email={account.user.email ?? ''} phone={privateProfile?.phone ?? ''} avatarUrl={avatarUrl} />;
}
