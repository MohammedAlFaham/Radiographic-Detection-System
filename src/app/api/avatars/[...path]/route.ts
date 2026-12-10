import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FILE_PATTERN = /^[0-9a-f-]{36}\.webp$/i;

/**
 * Streams an avatar only to a currently authenticated, email-confirmed,
 * non-suspended portal user. The object path must also be the active avatar_path
 * on a profile row visible under RLS. No shareable signed URL is issued.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  if (path.length !== 2 || !UUID_PATTERN.test(path[0]) || !FILE_PATTERN.test(path[1])) {
    return new NextResponse('Not found', { status: 404 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return new NextResponse('Unauthorized', { status: 401 });

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse('Unauthorized', { status: 401 });

  const filePath = `${path[0]}/${path[1]}`;
  const [{ data: callerSuspended, error: suspendedError }, { data: profile, error: profileError }] = await Promise.all([
    supabase.rpc('is_suspended'),
    supabase.from('profiles').select('avatar_path').eq('id', path[0]).maybeSingle(),
  ]);

  if (suspendedError || callerSuspended === true || profileError || !profile || profile.avatar_path !== filePath) {
    return new NextResponse('Not found', { status: 404 });
  }

  const { data: image, error } = await supabase.storage.from('avatars').download(filePath);
  if (error || !image) return new NextResponse('Not found', { status: 404 });

  return new NextResponse(await image.arrayBuffer(), {
    status: 200,
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  });
}
