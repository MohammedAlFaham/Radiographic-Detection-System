import { NextResponse } from 'next/server';
import { getCurrentAccount } from '@/lib/supabase/account';
import type { PortalNotification } from '@/lib/notifications/types';
import { safeNotificationHref } from '@/lib/notifications/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile || account.profile.suspended || account.profile.is_admin) {
    return NextResponse.json({ unreadCount: 0, items: [] }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }

  const [listResult, countResult] = await Promise.all([
    account.supabase
      .from('notifications')
      .select('id, type, link, is_read, created_at')
      .eq('user_id', account.user.id)
      .order('created_at', { ascending: false })
      .limit(6),
    account.supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', account.user.id)
      .eq('is_read', false),
  ]);

  if (listResult.error || countResult.error) {
    return NextResponse.json({ error: 'Notifications could not be loaded.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  const items = ((listResult.data ?? []) as PortalNotification[]).map((item) => ({
    ...item,
    link: safeNotificationHref(item.link),
  }));

  return NextResponse.json(
    { unreadCount: countResult.count ?? 0, items },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } },
  );
}
