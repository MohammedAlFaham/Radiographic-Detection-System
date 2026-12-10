import 'server-only';

import { getCurrentAccount } from '@/lib/supabase/account';
import type { PortalNotification } from '@/lib/notifications/types';

const PAGE_SIZE = 50;

export async function getNotificationsPageData(pageNumber: number) {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile || account.profile.suspended || account.profile.is_admin) {
    return { items: [] as PortalNotification[], totalCount: 0, unreadCount: 0, page: 1, pageSize: PAGE_SIZE, error: 'Your portal session is not available.' };
  }

  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? Math.min(pageNumber, 1_000_000) : 1;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const [listResult, unreadResult] = await Promise.all([
    account.supabase
      .from('notifications')
      .select('id, type, link, is_read, created_at', { count: 'exact' })
      .eq('user_id', account.user.id)
      .order('created_at', { ascending: false })
      .range(from, to),
    account.supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', account.user.id)
      .eq('is_read', false),
  ]);

  if (listResult.error || unreadResult.error) {
    return { items: [] as PortalNotification[], totalCount: 0, unreadCount: 0, page, pageSize: PAGE_SIZE, error: 'Notifications could not be loaded. Please refresh the page.' };
  }

  return {
    items: (listResult.data ?? []) as PortalNotification[],
    totalCount: listResult.count ?? 0,
    unreadCount: unreadResult.count ?? 0,
    page,
    pageSize: PAGE_SIZE,
    error: null as string | null,
  };
}
