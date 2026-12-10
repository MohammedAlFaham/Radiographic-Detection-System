import 'server-only';

import { requireAdminAccount } from '@/lib/admin/guard';

type ReviewRow = {
  scan_id: string;
  predicted_class: string;
  confirmed_class: string;
  model_confidence: number;
  doctor_id: string | null;
  created_at: string;
};

export async function getAdminReviewRecords(search = '', predicted = 'all', confirmed = 'all') {
  const access = await requireAdminAccount();
  if (!access.allowed) return { reviews: [], error: access.message };
  const allRows: ReviewRow[] = [];
  for (let offset = 0; ; offset += 1000) {
    let query = access.account.supabase
      .from('scan_reviews')
      .select('scan_id,predicted_class,confirmed_class,model_confidence,doctor_id,created_at')
      .order('created_at', { ascending: false });
    if (predicted !== 'all') query = query.eq('predicted_class', predicted);
    if (confirmed !== 'all') query = query.eq('confirmed_class', confirmed);
    const { data, error } = await query.range(offset, offset + 999);
    if (error) return { reviews: [], error: 'Review records could not be loaded.' };
    allRows.push(...((data ?? []) as ReviewRow[]));
    if (!data || data.length < 1000) break;
  }
  const needle = search.trim().toLowerCase();
  const filtered = allRows.filter((row) => !needle || row.scan_id.toLowerCase().includes(needle));
  const doctorIds = [...new Set(filtered.map((row) => row.doctor_id).filter(Boolean))] as string[];
  const names = new Map<string, string>();
  for (let offset = 0; offset < doctorIds.length; offset += 500) {
    const batch = doctorIds.slice(offset, offset + 500);
    const profileResult = await access.account.supabase.from('profiles').select('id,full_name').in('id', batch);
    if (profileResult.error) return { reviews: [], error: 'Doctor names could not be loaded.' };
    for (const profile of profileResult.data ?? []) names.set(profile.id, profile.full_name);
  }
  return {
    reviews: filtered.map((row) => ({ ...row, doctor_name: row.doctor_id ? names.get(row.doctor_id) ?? 'Deleted user' : 'Deleted user' })),
    error: null as string | null,
  };
}
