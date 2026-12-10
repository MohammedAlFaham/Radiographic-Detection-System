import Link from 'next/link';
import type { AccountProfile } from '@/lib/supabase/account';
import { ProfileEditor } from '@/components/profile/ProfileEditor';

export function ProfileCompletion({ profile, email, phone, avatarUrl }: { profile: AccountProfile; email: string; phone: string; avatarUrl: string | null }) {
  return <>
    <div className="mx-auto mt-8 max-w-5xl px-4 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-primary/30 bg-secondary p-4 text-sm leading-6 text-secondary-foreground">
        Your email is verified. Completing your profile photo and optional phone details is optional. You can <Link href="/portal" className="font-semibold underline">skip for now</Link>.
      </div>
    </div>
    <ProfileEditor profile={profile} email={email} phone={phone} avatarUrl={avatarUrl} completionMode />
  </>;
}
