'use server';

import 'server-only';

import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSiteUrl } from '@/lib/supabase/site-url';
import { indianPhoneRegex } from '@/lib/auth-validation';

export type ActionState = { ok: boolean; message: string };

const profileSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  designation: z.string().trim().min(1).max(120),
  hospital: z.string().trim().min(1).max(160),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  phone: z.string().trim().optional().default(''),
  phoneVisible: z.boolean(),
}).superRefine((value, ctx) => {
  if (value.phone && !indianPhoneRegex.test(value.phone)) {
    ctx.addIssue({ code: 'custom', path: ['phone'], message: 'Enter a valid Indian mobile number, with optional +91.' });
  }
});

async function requireActiveAccount() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { supabase: null, user: null, message: 'Supabase is not configured.' };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, message: 'Your session has expired. Please log in again.' };
  if (!user.email_confirmed_at) return { supabase, user: null, message: 'Confirm your email address before changing account details.' };
  const [{ data: profile }, { data: suspended, error: suspendedError }] = await Promise.all([
    supabase.from('profiles').select('id').eq('id', user.id).maybeSingle(),
    supabase.rpc('is_suspended'),
  ]);
  if (!profile || suspendedError || suspended === true) return { supabase, user: null, message: 'This account cannot make changes.' };
  return { supabase, user, message: '' };
}

export async function updateProfileAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = profileSchema.safeParse({
    fullName: formData.get('fullName'),
    designation: formData.get('designation'),
    hospital: formData.get('hospital'),
    city: formData.get('city'),
    state: formData.get('state'),
    phone: String(formData.get('phone') ?? ''),
    phoneVisible: formData.get('phoneVisible') === 'on',
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Check the profile fields.' };

  const { supabase, user, message } = await requireActiveAccount();
  if (!supabase || !user) return { ok: false, message };
  const value = parsed.data;

  const { error: phoneError } = await supabase.from('profile_private').update({ phone: value.phone || null }).eq('id', user.id);
  if (phoneError) return { ok: false, message: 'Your profile could not be updated. Please try again.' };

  const { error: profileError } = await supabase.from('profiles').update({
    full_name: value.fullName,
    designation: value.designation,
    hospital: value.hospital,
    city: value.city,
    state: value.state,
    phone_visible: value.phoneVisible,
  }).eq('id', user.id);
  if (profileError) return { ok: false, message: 'Your profile could not be updated. Please try again.' };

  revalidatePath('/portal');
  revalidatePath('/portal/profile');
  return { ok: true, message: 'Profile updated.' };
}

export async function requestEmailChangeAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const email = z.string().trim().email().safeParse(formData.get('email'));
  if (!email.success) return { ok: false, message: 'Enter a valid new email address.' };
  const { supabase, user, message } = await requireActiveAccount();
  if (!supabase || !user) return { ok: false, message };
  const nextPath = encodeURIComponent('/portal/profile?emailChange=sent');
  const { error } = await supabase.auth.updateUser(
    { email: email.data.toLowerCase() },
    { emailRedirectTo: `${getSiteUrl()}/auth/callback?next=${nextPath}` },
  );
  if (error) return { ok: false, message: 'The email change could not be requested. Please try again.' };
  return { ok: true, message: 'Confirmation instructions have been sent. Your email changes only after verification.' };
}

export async function uploadAvatarAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase, user, message } = await requireActiveAccount();
  if (!supabase || !user) return { ok: false, message };
  const file = formData.get('avatar');
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: 'Choose a JPG, PNG or WebP photo.' };
  if (file.size > 2 * 1024 * 1024) return { ok: false, message: 'The photo must be 2 MB or smaller.' };
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return { ok: false, message: 'Only JPG, PNG and WebP photos are accepted.' };

  let output: Buffer;
  try {
    const input = Buffer.from(await file.arrayBuffer());
    const image = sharp(input, { failOn: 'error' });
    const metadata = await image.metadata();
    if (!metadata.format || !['jpeg', 'png', 'webp'].includes(metadata.format)) {
      return { ok: false, message: 'The uploaded file is not a supported image.' };
    }
    if (!metadata.width || !metadata.height || metadata.width < 1 || metadata.height < 1) {
      return { ok: false, message: 'The image dimensions could not be read.' };
    }
    // Re-encoding into a fresh WebP removes EXIF, GPS, IPTC and other source metadata.
    // Rotation is applied from EXIF before metadata is discarded; crop is square.
    const squareSide = Math.min(metadata.width, metadata.height);
    output = await sharp(input, { failOn: 'error' })
      .rotate()
      .resize(squareSide, squareSide, { fit: 'cover', position: 'centre' })
      .webp({ quality: 84, effort: 4 })
      .toBuffer();
  } catch {
    return { ok: false, message: 'The image could not be processed. Try another photo.' };
  }

  const filePath = `${user.id}/${randomUUID()}.webp`;
  // Storage writes deliberately use the server-only client so a browser cannot
  // bypass image decoding, square cropping or metadata stripping.
  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return { ok: false, message: 'Photo upload is temporarily unavailable. Please contact the project administrator.' };
  }
  const { data: currentProfile, error: currentProfileError } = await supabase.from('profiles').select('avatar_path').eq('id', user.id).single();
  if (currentProfileError || !currentProfile) return { ok: false, message: 'Your profile could not be loaded. Please try again.' };

  const { error: uploadError } = await admin.storage.from('avatars').upload(filePath, output, {
    contentType: 'image/webp',
    cacheControl: '0',
    upsert: false,
  });
  if (uploadError) return { ok: false, message: 'The profile photo could not be uploaded. Please try again.' };

  const { error: updateError } = await supabase.from('profiles').update({ avatar_path: filePath }).eq('id', user.id);
  if (updateError) {
    await admin.storage.from('avatars').remove([filePath]);
    return { ok: false, message: 'The profile photo could not be saved. Please try again.' };
  }
  if (currentProfile?.avatar_path) await admin.storage.from('avatars').remove([currentProfile.avatar_path]);

  revalidatePath('/portal');
  revalidatePath('/portal/profile');
  return { ok: true, message: 'Profile photo updated.' };
}

export async function removeAvatarAction(_previous: ActionState, _formData: FormData): Promise<ActionState> {
  const { supabase, user, message } = await requireActiveAccount();
  if (!supabase || !user) return { ok: false, message };
  const { data: profile, error: selectError } = await supabase.from('profiles').select('avatar_path').eq('id', user.id).single();
  if (selectError) return { ok: false, message: 'The profile photo could not be loaded. Please try again.' };
  if (profile.avatar_path) {
    try {
      const admin = createSupabaseAdminClient();
      const { error } = await admin.storage.from('avatars').remove([profile.avatar_path]);
      if (error) return { ok: false, message: 'The profile photo could not be removed. Please try again.' };
    } catch {
      return { ok: false, message: 'Photo removal is temporarily unavailable. Please contact the project administrator.' };
    }
  }
  const { error: updateError } = await supabase.from('profiles').update({ avatar_path: null }).eq('id', user.id);
  if (updateError) return { ok: false, message: 'The profile photo could not be saved. Please try again.' };
  revalidatePath('/portal');
  revalidatePath('/portal/profile');
  return { ok: true, message: 'Profile photo removed. Your initials will be shown instead.' };
}

export async function deleteAccountAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const confirmation = String(formData.get('confirmation') ?? '');
  if (confirmation !== 'DELETE') return { ok: false, message: 'Type DELETE exactly to confirm account deletion.' };
  const { supabase, user, message } = await requireActiveAccount();
  if (!supabase || !user) return { ok: false, message };

  try {
    const admin = createSupabaseAdminClient();
    const { data: profile } = await supabase.from('profiles').select('avatar_path').eq('id', user.id).maybeSingle();
    if (profile?.avatar_path) {
      const { error: storageError } = await admin.storage.from('avatars').remove([profile.avatar_path]);
      if (storageError) return { ok: false, message: 'Your photo could not be removed. Account deletion was not completed.' };
    }
    // auth.users -> profiles/profile_private cascade; posts/comments/error reports
    // keep their content with nullable author IDs, rendered as "Deleted user".
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) return { ok: false, message: 'Your account could not be deleted. Please contact the project administrator.' };
  } catch {
    return { ok: false, message: 'Account deletion is temporarily unavailable. Please contact the project administrator.' };
  }

  // Deleting the Auth user may invalidate the current session before sign-out.
  try { await supabase.auth.signOut(); } catch { /* deletion has already succeeded */ }
  revalidatePath('/', 'layout');
  redirect('/login?account=deleted');
}

export async function logoutAction() {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  redirect('/login');
}

