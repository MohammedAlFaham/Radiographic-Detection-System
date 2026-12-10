import type { ReactNode } from 'react';
import { PublicLayoutClient } from '@/components/layout/PublicLayoutClient';

export function PublicLayout({ children, user }: { children: ReactNode; user: { fullName: string; isAdmin: boolean } | null }) {
  return <PublicLayoutClient user={user}>{children}</PublicLayoutClient>;
}
