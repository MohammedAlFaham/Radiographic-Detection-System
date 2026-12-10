import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSiteUrl, safeInternalPath } from '@/lib/supabase/site-url';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const next = safeInternalPath(request.nextUrl.searchParams.get('next'), '/portal/complete-profile');
  const siteUrl = getSiteUrl();
  const localRedirect = (path: string) => NextResponse.redirect(new URL(path, siteUrl));
  if (!code) return localRedirect('/login?error=verification-link');

  const supabase = await createSupabaseServerClient();
  if (!supabase) return localRedirect('/login?error=configuration');
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return localRedirect('/login?error=verification-link');

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return localRedirect('/login?error=verification-link');
  const [{ data: profile, error: profileError }, { data: isAdmin, error: adminError }, { data: isSuspended, error: suspendedError }] = await Promise.all([
    supabase.from('profiles').select('id').eq('id', user.id).maybeSingle(),
    supabase.rpc('is_admin'),
    supabase.rpc('is_suspended'),
  ]);
  if (profileError || adminError || suspendedError || !profile || isSuspended === true) {
    await supabase.auth.signOut();
    return localRedirect('/login?error=account');
  }
  if (isAdmin === true) return localRedirect('/admin');
  return localRedirect(next);
}
