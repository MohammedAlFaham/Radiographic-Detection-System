import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSiteUrl } from '@/lib/supabase/site-url';
import { rejectCrossOrigin, jsonError } from '@/lib/auth-api';
import { captchaIsEnabled } from '@/lib/auth-validation';

const requestSchema = z.object({
  email: z.string().trim().email().max(254),
  captchaToken: z.string().optional().default(''),
});

export async function POST(request: NextRequest) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const body: unknown = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return jsonError('Enter a valid email address.');
  const email = parsed.data.email.toLowerCase();
  if (captchaIsEnabled() && !parsed.data.captchaToken) return jsonError('Complete the CAPTCHA challenge.');
  const supabase = await createSupabaseServerClient();
  if (!supabase) return jsonError('Supabase is not configured.', 503);

  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${getSiteUrl()}/auth/callback?next=/reset-password`,
    captchaToken: parsed.data.captchaToken || undefined,
  });
  // Always return the same response to avoid revealing whether an email exists.
  return NextResponse.json({ ok: true, message: 'If an account exists for that email, a password reset link has been sent.' });
}
