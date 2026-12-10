'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getCurrentAccount } from '@/lib/supabase/account';

async function getActiveRecipient() {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile || account.profile.suspended || account.profile.is_admin) return null;
  return account;
}

export async function markNotificationReadAction(notificationId: string): Promise<{ ok: boolean }> {
  if (!z.string().uuid().safeParse(notificationId).success) return { ok: false };
  const account = await getActiveRecipient();
  if (!account) return { ok: false };
  const { error } = await account.supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', account.user.id);
  if (error) return { ok: false };
  revalidatePath('/portal/notifications');
  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<{ ok: boolean }> {
  const account = await getActiveRecipient();
  if (!account) return { ok: false };
  const { error } = await account.supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', account.user.id)
    .eq('is_read', false);
  if (error) return { ok: false };
  revalidatePath('/portal/notifications');
  revalidatePath('/portal');
  return { ok: true };
}
