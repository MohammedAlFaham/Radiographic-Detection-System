import 'server-only';

import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';

export type AccountProfile = {
  id: string;
  full_name: string;
  username: string;
  role: 'Doctor' | 'Nurse' | 'Radiologist' | 'Other healthcare professional';
  designation: string;
  hospital: string;
  city: string;
  state: string;
  phone_visible: boolean;
  avatar_path: string | null;
  verification_status: 'unverified' | 'verified_doctor' | 'verified_nurse';
  is_admin: boolean;
  suspended: boolean;
};

export async function getCurrentAccount() {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return null;
  // Fail closed if Supabase email confirmation is disabled or an old session
  // exists for an unconfirmed account. The database RLS also checks this.
  if (!user.email_confirmed_at) return { user, profile: null, supabase };

  const [{ data: profile, error: profileError }, { data: isAdmin, error: adminError }, { data: isSuspended, error: suspendedError }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, username, role, designation, hospital, city, state, phone_visible, avatar_path, verification_status')
      .eq('id', user.id)
      .maybeSingle(),
    supabase.rpc('is_admin'),
    supabase.rpc('is_suspended'),
  ]);

  if (profileError || !profile || adminError || suspendedError) return { user, profile: null, supabase };
  return {
    user,
    profile: { ...profile, is_admin: isAdmin === true, suspended: isSuspended === true } as AccountProfile,
    supabase,
  };
}

export function getAvatarImageUrl(path: string | null | undefined) {
  if (!path) return null;
  const segments = path.split('/');
  if (segments.length !== 2 || !segments.every((segment) => segment && segment !== '.' && segment !== '..')) return null;
  return `/api/avatars/${segments.map(encodeURIComponent).join('/')}`;
}
