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
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email,
    options: {
      emailRedirectTo: `${getSiteUrl()}/auth/callback?next=/portal/complete-profile`,
      captchaToken: parsed.data.captchaToken || undefined,
    },
  });
  if (error) return jsonError('The confirmation email could not be resent. Check the address and try again.', 400);
  return NextResponse.json({ ok: true, message: 'If confirmation is still required, a new email has been sent.' });
}
