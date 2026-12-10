'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ShieldCheck, LogOut } from 'lucide-react';
import { AdminNavigation } from '@/components/layout/AdminNavigation';
import { LanguageDropdown } from '@/components/shared/LanguageDropdown';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { useLanguage } from '@/components/providers/LanguageProvider';
import { logoutAction } from '@/app/actions/account';

export function AdminLayout({ children, admin }: { children: ReactNode; admin: { name: string; email: string; role: string } }) {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-background text-foreground lg:flex">
      <aside className="flex w-full shrink-0 flex-col bg-admin-sidebar p-4 text-admin-sidebar-foreground lg:sticky lg:top-0 lg:h-screen lg:w-72">
        <div className="border-b border-admin-sidebar-border px-3 pb-5 pt-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-admin-sidebar-muted">Team NeuroForge</p>
          <p className="mt-2 text-xl font-semibold">Admin Console</p>
        </div>
        <nav className="mt-5 grid grid-cols-2 gap-1 sm:grid-cols-4 lg:flex lg:flex-col" aria-label="Admin navigation">
          <AdminNavigation />
        </nav>
        <div className="mt-auto hidden border-t border-admin-sidebar-border pt-4 lg:block">
          <Link href="/" className="nf-nav-link rounded-xl px-3 py-2 text-sm text-admin-sidebar-muted hover:bg-admin-sidebar-hover hover:text-admin-sidebar-foreground">{t('common.backToWebsite')}</Link>
          <form action={logoutAction}><button type="submit" className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-admin-sidebar-muted hover:bg-admin-sidebar-hover hover:text-admin-sidebar-foreground"><LogOut size={15}/> {t('common.logout')}</button></form>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-border bg-background px-4 py-3 sm:px-6">
          <div><p className="text-sm font-semibold">Admin Console</p><p className="mt-0.5 text-xs text-muted-foreground">{admin.name} · {admin.role} · {admin.email}</p></div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary sm:inline-flex"><ShieldCheck size={14}/> Administrator</span>
            <LanguageDropdown />
            <ThemeToggle />
            <Link href="/" className="nf-nav-link hidden rounded-xl px-3 py-2 text-sm text-muted-foreground hover:text-primary sm:inline">{t('common.backToWebsite')}</Link>
            <form action={logoutAction}><button type="submit" className="rounded-xl border border-border px-3 py-2 text-sm font-medium hover:bg-muted">{t('common.logout')}</button></form>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
