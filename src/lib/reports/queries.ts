import 'server-only';

import { getCurrentAccount } from '@/lib/supabase/account';

export type MyErrorReport = {
  id: string;
  reference_number: string;
  error_type: string;
  predicted: string | null;
  actual: string | null;
  description: string;
  status: string;
  created_at: string;
};

export async function getMyErrorReports() {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile || account.profile.suspended || account.profile.is_admin) {
    return { reports: [] as MyErrorReport[], error: 'Your portal session is not available.' };
  }

  const { data, error } = await account.supabase
    .from('error_reports')
    .select('id, reference_number, error_type, predicted, actual, description, status, created_at')
    .eq('reporter_id', account.user.id)
    .order('created_at', { ascending: false });

  if (error) return { reports: [] as MyErrorReport[], error: 'Your reports could not be loaded. Please refresh the page.' };
  return { reports: (data ?? []) as MyErrorReport[], error: null as string | null };
}
