import { NotificationHistory } from '@/components/notifications/NotificationHistory';
import { getNotificationsPageData } from '@/lib/notifications/queries';

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const requestedPage = Number(params.page ?? '1');
  const data = await getNotificationsPageData(requestedPage);
  return (
    <NotificationHistory
      initialItems={data.items}
      initialError={data.error}
      page={data.page}
      pageSize={data.pageSize}
      totalCount={data.totalCount}
      unreadCount={data.unreadCount}
    />
  );
}
