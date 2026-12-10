/* eslint-disable @next/next/no-img-element -- Private avatar routes require the visitor's session cookie and must not be fetched by the image optimizer. */
"use client";

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Menu, X, ChevronDown, UserCircle2 } from 'lucide-react';
import { LanguageDropdown } from '@/components/shared/LanguageDropdown';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { useLanguage } from '@/components/providers/LanguageProvider';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { logoutAction } from '@/app/actions/account';
import type { AccountProfile } from '@/lib/supabase/account';

const portalItems = [
  ["portal.sidebar.discussions", "/portal/discussions"],
  ["portal.sidebar.myPosts", "/portal/my-posts"],
  ["portal.sidebar.scan", "/portal/scan"],
  ["portal.sidebar.report", "/portal/report"],
  ["portal.sidebar.myReports", "/portal/my-reports"],
  ["portal.sidebar.notifications", "/portal/notifications"],
  ["portal.sidebar.performance", "/portal/performance"],
  ["portal.sidebar.knowledge", "/portal/knowledge"],
  ["portal.sidebar.profile", "/portal/profile"],
] as const;

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'U';
}

function verificationLabel(profile: AccountProfile) {
  if (profile.verification_status === 'verified_doctor') return 'Verified Doctor';
  if (profile.verification_status === 'verified_nurse') return 'Verified Nurse';
  return 'Unverified';
}

export function PortalLayout({ children, account }: { children: ReactNode; account: { profile: AccountProfile; avatarUrl: string | null; initialUnreadCount: number } }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useLanguage();
  const profile = account.profile;
  const visiblePortalItems = portalItems.filter(([key]) => key !== 'portal.sidebar.performance' || profile.verification_status === 'verified_doctor');

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 flex min-h-16 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-xl sm:px-6">
        <div className="flex items-center gap-3">
          <button type="button" className="inline-flex size-10 items-center justify-center rounded-xl border border-border lg:hidden" onClick={() => setMobileOpen((value) => !value)} aria-label={t("common.menu")}>
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <Link href="/portal" className="nf-touch-target inline-flex min-h-11 items-center font-semibold">{t("brand.name")}</Link>
        </div>
        <div className="flex items-center gap-2">
          <LanguageDropdown />
          <ThemeToggle />
          <NotificationBell initialUnreadCount={account.initialUnreadCount} />
          <details className="relative">
            <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-xl border border-border px-2.5 py-1.5 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="nf-image-frame flex size-8 items-center justify-center overflow-hidden rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">
                {account.avatarUrl ? <img src={account.avatarUrl} alt="" className="h-full w-full object-cover" /> : initials(profile.full_name)}
              </span>
              <span className="hidden max-w-44 text-left sm:block">
                <span className="block truncate text-xs font-semibold">{profile.full_name}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-1">
                  <span className="max-w-24 truncate text-[10px] text-muted-foreground">{profile.role}</span>
                  <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[9px] font-semibold text-secondary-foreground">{verificationLabel(profile)}</span>
                </span>
              </span>
              <ChevronDown size={14} className="text-muted-foreground" />
            </summary>
            <div className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-border bg-card p-3 shadow-soft">
              <div className="border-b border-border px-2 pb-3">
                <p className="truncate text-sm font-semibold">{profile.full_name}</p>
                <p className="mt-1 text-xs text-muted-foreground">@{profile.username}</p>
                <p className="mt-1 text-xs text-muted-foreground">{profile.role}</p>
                <p className="mt-1 text-xs font-medium text-primary">{verificationLabel(profile)}</p>
              </div>
              <Link href="/portal/profile" className="mt-2 flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-muted"><UserCircle2 size={16} /> My Profile</Link>
              <form action={logoutAction} className="mt-1"><button type="submit" className="w-full rounded-lg px-2 py-2 text-left text-sm text-destructive hover:bg-muted">Log out</button></form>
            </div>
          </details>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1600px]">
        <aside className={`${mobileOpen ? "fixed inset-y-16 left-0 z-30 flex" : "hidden"} w-72 shrink-0 flex-col border-r border-border bg-card p-4 lg:sticky lg:top-16 lg:flex lg:h-[calc(100vh-4rem)]`}>
          <div className="mb-5 rounded-2xl bg-surface-subtle p-4">
            <p className="font-semibold text-foreground">{profile.full_name}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{profile.designation} · {verificationLabel(profile)}</p>
          </div>
          <nav className="flex flex-col gap-1" aria-label={t("portal.navigationLabel")}>
            {visiblePortalItems.map(([key, href]) => (
              <Link key={key} href={href} onClick={() => setMobileOpen(false)} className="nf-nav-link rounded-xl px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t(key)}</Link>
            ))}
          </nav>
          <div className="mt-auto border-t border-border pt-4">
            <Link href="/" className="nf-nav-link block rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">{t("common.backToWebsite")}</Link>
            <form action={logoutAction}><button type="submit" className="block w-full rounded-xl px-3 py-2 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground">{t("common.logout")}</button></form>
          </div>
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
