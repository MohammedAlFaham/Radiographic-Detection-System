import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { requireAdminAccount } from '@/lib/admin/guard';

export default async function AdminRouteLayout({ children }: { children: ReactNode }) {
  const access = await requireAdminAccount();
  if (!access.allowed && access.status === 401) redirect('/login?next=%2Fadmin');
  if (!access.allowed) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-5 py-12 text-foreground">
        <section className="max-w-lg rounded-3xl border border-border bg-card p-8 text-center shadow-soft">
          <h1 className="text-2xl font-semibold">Access denied</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">The Admin Console is available only to accounts granted administrator access.</p>
          <Link href="/portal" className="mt-6 inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Back to portal</Link>
        </section>
      </main>
    );
  }
  return <AdminLayout admin={{ name: access.account.profile.full_name, email: access.account.user.email ?? '', role: access.account.profile.role }}>{children}</AdminLayout>;
}
