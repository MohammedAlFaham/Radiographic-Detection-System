import { NextRequest, NextResponse } from 'next/server';
import { loginSchema, captchaIsEnabled } from '@/lib/auth-validation';
import { rejectCrossOrigin, jsonError } from '@/lib/auth-api';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { safeInternalPath } from '@/lib/supabase/site-url';

export async function POST(request: NextRequest) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  let body: unknown;
  try { body = await request.json(); } catch { return jsonError('Invalid sign-in request.'); }
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Enter your sign-in details.');

  const { identifier, password, captchaToken, next } = parsed.data;
  if (captchaIsEnabled() && !captchaToken) return jsonError('Complete the CAPTCHA challenge.');
  const supabase = await createSupabaseServerClient();
  if (!supabase) return jsonError('Sign-in is temporarily unavailable. Please try again later.', 503);

  let email = identifier.toLowerCase();
  let usernameResolved = true;
  if (!identifier.includes('@')) {
    if (!/^[A-Za-z0-9_]{4,20}$/.test(identifier)) return jsonError('Invalid email or username, or password.', 401);
    try {
      // Private email resolution stays entirely on the server. The HTTP response
      // contains only a success flag and a local redirect path, never the email.
      const admin = createSupabaseAdminClient();
      const { data: profile } = await admin.from('profiles').select('id').eq('username', identifier.toLowerCase()).maybeSingle();
      if (!profile) {
        usernameResolved = false;
        email = `unknown-${identifier.toLowerCase()}@invalid.invalid`;
      } else {
        const { data: privateProfile } = await admin.from('profile_private').select('email').eq('id', profile.id).maybeSingle();
        if (!privateProfile?.email) {
          usernameResolved = false;
          email = `unknown-${identifier.toLowerCase()}@invalid.invalid`;
        } else {
          email = privateProfile.email;
        }
      }
    } catch {
      return jsonError('Sign-in is temporarily unavailable. Please try again later.', 503);
    }
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken: captchaToken || undefined } });
  if (!usernameResolved || error || !data.user) return jsonError('Invalid email or username, or password. Check your email verification if this is a new account.', 401);

  const [{ data: isAdmin, error: adminError }, { data: isSuspended, error: suspendedError }] = await Promise.all([
    supabase.rpc('is_admin'),
    supabase.rpc('is_suspended'),
  ]);

  if (adminError || suspendedError) {
    await supabase.auth.signOut();
    return jsonError('Your account permissions could not be checked. Contact the project administrator.', 403);
  }
  if (isSuspended === true) {
    await supabase.auth.signOut();
    return jsonError('This account is suspended. Contact the project administrator.', 403);
  }

  const requestedPath = safeInternalPath(next, '/portal');
  const parsedNext = new URL(requestedPath, 'https://neuroforge.invalid');
  const portalRedirect = parsedNext.origin === 'https://neuroforge.invalid' && parsedNext.pathname.startsWith('/portal/')
    ? `${parsedNext.pathname}${parsedNext.search}${parsedNext.hash}`
    : '/portal';
  return NextResponse.json({ ok: true, redirectTo: isAdmin === true ? '/admin' : portalRedirect });
}
