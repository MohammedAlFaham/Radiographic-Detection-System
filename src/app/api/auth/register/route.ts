import { NextRequest, NextResponse } from 'next/server';
import { registerSchema, captchaIsEnabled } from '@/lib/auth-validation';
import { rejectCrossOrigin, jsonError } from '@/lib/auth-api';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSiteUrl } from '@/lib/supabase/site-url';

export async function POST(request: NextRequest) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  let body: unknown;
  try { body = await request.json(); } catch { return jsonError('Invalid registration request.'); }
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: parsed.error.issues[0]?.message ?? 'Check the registration fields.' }, { status: 400 });
  }

  const values = parsed.data;
  if (captchaIsEnabled() && !values.captchaToken) return jsonError('Complete the CAPTCHA challenge.');

  const supabase = await createSupabaseServerClient();
  if (!supabase) return jsonError('Registration is temporarily unavailable. Please try again later.', 503);

  const username = values.username.toLowerCase();
  const { data: usernameAvailable, error: usernameError } = await supabase.rpc('username_available', { candidate: username });
  if (usernameError) return jsonError('Username availability could not be checked. Try again.');
  if (!usernameAvailable) return jsonError('That username is already taken. Choose another one.', 409);

  const siteUrl = getSiteUrl();
  const { error } = await supabase.auth.signUp({
    email: values.email.toLowerCase(),
    password: values.password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback?next=/portal/complete-profile`,
      captchaToken: values.captchaToken || undefined,
      data: {
        full_name: values.fullName,
        username,
        role: values.role,
        designation: values.designation,
        hospital: values.hospital,
        city: values.city,
        state: values.state,
        phone: values.phone || null,
        phone_visible: values.phoneVisible,
        registration_number: values.registrationNumber || null,
        terms_accepted: true,
      },
    },
  });

  if (error) {
    // Auth/provider errors can include internal configuration and account-state details.
    // Keep the response generic to avoid leaking infrastructure details or account enumeration.
    return jsonError('We could not complete registration. Check the details or try signing in.', 400);
  }

  // Deliberately do not return Auth user details or any email lookup result.
  return NextResponse.json({ ok: true, requiresEmailVerification: true });
}
