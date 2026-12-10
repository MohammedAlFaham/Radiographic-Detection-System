"use client";

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, CheckCheck, ChevronRight, LoaderCircle } from 'lucide-react';
import { markAllNotificationsReadAction, markNotificationReadAction } from '@/app/actions/notifications';
import { useLanguage } from '@/components/providers/LanguageProvider';
import { notificationMessageKey, safeNotificationHref, type PortalNotification } from '@/lib/notifications/types';

type NotificationResponse = { unreadCount: number; items: PortalNotification[] };

function formatTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function NotificationBell({ initialUnreadCount = 0 }: { initialUnreadCount?: number }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [items, setItems] = useState<PortalNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [pending, startTransition] = useTransition();
  const [bellShaking, setBellShaking] = useState(false);
  const previousUnreadRef = useRef(initialUnreadCount);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/notifications', { cache: 'no-store', credentials: 'same-origin' });
      if (!response.ok) return;
      const data = await response.json() as NotificationResponse;
      const nextUnread = Number.isFinite(data.unreadCount) ? data.unreadCount : 0;
      if (nextUnread > previousUnreadRef.current) {
        setBellShaking(true);
        if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
        shakeTimerRef.current = setTimeout(() => setBellShaking(false), 680);
      }
      previousUnreadRef.current = nextUnread;
      setUnreadCount(nextUnread);
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      // Keep the last known state. Navigation and the next scheduled refresh retry.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setUnreadCount(initialUnreadCount);
    previousUnreadRef.current = initialUnreadCount;
  }, [initialUnreadCount]);

  useEffect(() => () => {
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
  }, []);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => void refresh(), 60_000);
    return () => window.clearInterval(interval);
  }, [pathname, refresh]);

  function markAllRead() {
    startTransition(async () => {
      const result = await markAllNotificationsReadAction();
      if (result.ok) {
        setUnreadCount(0);
        previousUnreadRef.current = 0;
        setBellShaking(false);
        setItems((current) => current.map((item) => ({ ...item, is_read: true })));
        router.refresh();
      }
    });
  }

  function openNotification(item: PortalNotification) {
    if (item.is_read) return;
    startTransition(async () => {
      const result = await markNotificationReadAction(item.id);
      if (!result.ok) {
        await refresh();
        return;
      }
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, is_read: true } : entry));
      setUnreadCount((count) => Math.max(0, count - 1));
      previousUnreadRef.current = Math.max(0, previousUnreadRef.current - 1);
      router.refresh();
    });
  }

  return (
    <div className="relative">
      <button type="button" onClick={() => { setOpen((value) => !value); if (!open) void refresh(); }} aria-label={t('portal.sidebar.notifications')} aria-expanded={open} className={`relative inline-flex size-10 items-center justify-center rounded-xl border border-border text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${bellShaking ? 'nf-bell-shake' : ''}`}>
        <Bell size={17} aria-hidden="true" />
        {unreadCount > 0 ? <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full border-2 border-background bg-primary px-1 text-[10px] font-bold leading-4 text-primary-foreground">{unreadCount}</span> : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-card shadow-soft" role="dialog" aria-label={t('notifications.title')}>
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-foreground">{t('notifications.title')}</p>
              <p className="text-xs text-muted-foreground">{t('notifications.unreadCount').replace('{count}', String(unreadCount))}</p>
            </div>
            <button type="button" onClick={markAllRead} disabled={pending || unreadCount === 0} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-primary hover:bg-secondary disabled:opacity-50"><CheckCheck size={14} />{t('notifications.markAllRead')}</button>
          </div>
          {loading && items.length === 0 ? <div className="flex justify-center p-6"><LoaderCircle className="size-5 animate-spin text-muted-foreground" /></div> : items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t('notifications.empty')}</p>
          ) : (
            <ul className="max-h-[24rem] divide-y divide-border overflow-y-auto">
              {items.map((item) => (
                <li key={item.id}>
                  <Link href={safeNotificationHref(item.link)} onClick={() => { openNotification(item); setOpen(false); }} className={`block px-4 py-3 transition-colors hover:bg-muted ${item.is_read ? 'opacity-75' : 'bg-secondary/40'}`}>
                    <span className="flex items-start gap-2">
                      {!item.is_read ? <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label={t('notifications.unread')} /> : <span className="mt-1.5 size-2 shrink-0" />}
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm leading-5 text-foreground">{t(notificationMessageKey(item.type))}</span>
                        <time className="mt-1 block text-[11px] text-muted-foreground">{formatTime(item.created_at)}</time>
                      </span>
                      <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/portal/notifications" onClick={() => setOpen(false)} className="flex items-center justify-center border-t border-border px-4 py-3 text-sm font-semibold text-primary hover:bg-muted">{t('notifications.viewAll')}</Link>
        </div>
      ) : null}
    </div>
  );
}
