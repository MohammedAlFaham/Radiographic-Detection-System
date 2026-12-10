"use client";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCheck, Bell, Circle } from 'lucide-react';
import { markAllNotificationsReadAction, markNotificationReadAction } from '@/app/actions/notifications';
import { useLanguage } from '@/components/providers/LanguageProvider';
import { notificationMessageKey, safeNotificationHref, type PortalNotification } from '@/lib/notifications/types';

function formatTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function NotificationHistory({
  initialItems,
  initialError,
  page,
  pageSize,
  totalCount,
  unreadCount,
}: {
  initialItems: PortalNotification[];
  initialError: string | null;
  page: number;
  pageSize: number;
  totalCount: number;
  unreadCount: number;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  async function markAll() {
    const result = await markAllNotificationsReadAction();
    if (result.ok) router.refresh();
  }

  async function markOne(id: string) {
    await markNotificationReadAction(id);
    router.refresh();
  }

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Doctors' Portal</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">{t('notifications.title')}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{t('notifications.historyDescription')}</p>
        </div>
        <button type="button" onClick={markAll} disabled={unreadCount === 0} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"><CheckCheck className="size-4" />{t('notifications.markAllRead')}</button>
      </div>

      {initialError ? <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{initialError}</p> : initialItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-14 text-center">
          <Bell className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-4 text-sm text-muted-foreground">{t('notifications.empty')}</p>
        </div>
      ) : (
        <>
          <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {initialItems.map((item) => (
              <Link key={item.id} href={safeNotificationHref(item.link)} onClick={() => { if (!item.is_read) void markOne(item.id); }} className={`flex items-start gap-3 px-4 py-4 transition-colors hover:bg-muted sm:px-5 ${item.is_read ? '' : 'bg-secondary/30'}`}>
                <Circle className={`mt-1 size-3 shrink-0 ${item.is_read ? 'text-transparent' : 'fill-primary text-primary'}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-6 text-foreground">{t(notificationMessageKey(item.type))}</span>
                  <time className="mt-1 block text-xs text-muted-foreground">{formatTime(item.created_at)}</time>
                </span>
              </Link>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">{t('notifications.pageInfo').replace('{page}', String(page)).replace('{pages}', String(totalPages))}</span>
            <div className="flex gap-2">
              <Link aria-disabled={page <= 1} className={`rounded-lg border border-border px-3 py-2 text-sm ${page <= 1 ? 'pointer-events-none opacity-40' : 'hover:bg-muted'}`} href={`/portal/notifications?page=${Math.max(1, page - 1)}`}>{t('notifications.previous')}</Link>
              <Link aria-disabled={page >= totalPages} className={`rounded-lg border border-border px-3 py-2 text-sm ${page >= totalPages ? 'pointer-events-none opacity-40' : 'hover:bg-muted'}`} href={`/portal/notifications?page=${Math.min(totalPages, page + 1)}`}>{t('notifications.next')}</Link>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
