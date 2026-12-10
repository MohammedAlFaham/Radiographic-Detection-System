import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET(request: NextRequest) {
  const candidate = request.nextUrl.searchParams.get('username') ?? '';
  if (!/^[A-Za-z0-9_]{4,20}$/.test(candidate)) {
    return NextResponse.json({ available: false, valid: false });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ available: false, configured: false }, { status: 503 });

  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.rpc('username_available', { candidate });
  if (error) return NextResponse.json({ available: false, configured: true }, { status: 503 });
  return NextResponse.json({ available: data === true, valid: true });
}
