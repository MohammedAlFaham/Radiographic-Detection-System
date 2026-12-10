import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { rejectCrossOrigin, jsonError } from '@/lib/auth-api';

const schema = z.object({ password: z.string().min(8).max(128) });

export async function POST(request: NextRequest) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError('Password must contain at least 8 characters.');
  const supabase = await createSupabaseServerClient();
  if (!supabase) return jsonError('Supabase is not configured.', 503);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return jsonError('This reset link is no longer active. Request a new one.', 401);
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return jsonError('The password could not be updated. Request a new reset link and try again.', 400);
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
