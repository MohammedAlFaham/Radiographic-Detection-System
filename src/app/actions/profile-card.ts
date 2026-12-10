'use server';

import { z } from 'zod';
import { getCurrentAccount, getAvatarImageUrl } from '@/lib/supabase/account';

const uuidSchema = z.string().uuid();

export type PortalProfileCardData = {
  id: string;
  fullName: string;
  username: string;
  role: string;
  designation: string;
  verificationStatus: 'unverified' | 'verified_doctor' | 'verified_nurse';
  avatarUrl: string | null;
  phone: string | null;
};

/**
 * Load a portal-safe profile card. The phone number is never selected from
 * profile_private directly: get_visible_phone() applies the opt-in and
 * verified-professional/admin rules in PostgreSQL.
 */
export async function getPortalProfileCard(input: unknown): Promise<PortalProfileCardData | null> {
  const parsed = uuidSchema.safeParse(input);
  if (!parsed.success) return null;

  const account = await getCurrentAccount();
  if (!account?.user || !account.profile || account.profile.suspended) return null;

  const { data: profile, error } = await account.supabase
    .from('profiles')
    .select('id, full_name, username, role, designation, verification_status, avatar_path')
    .eq('id', parsed.data)
    .maybeSingle();

  if (error || !profile) return null;

  const { data: phone, error: phoneError } = await account.supabase.rpc('get_visible_phone', {
    user_id: parsed.data,
  });

  return {
    id: profile.id,
    fullName: profile.full_name,
    username: profile.username,
    role: profile.role,
    designation: profile.designation,
    verificationStatus: profile.verification_status,
    avatarUrl: getAvatarImageUrl(profile.avatar_path),
    phone: phoneError || typeof phone !== 'string' || !phone ? null : phone,
  };
}
