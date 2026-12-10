import 'server-only';

import { requireAdminAccount } from '@/lib/admin/guard';

export async function getAdminReports(search = '', status = 'all', type = 'all') {
  const access = await requireAdminAccount();
  if (!access.allowed) return { reports: [], error: access.message };
  const allRows: Array<{ id: string; reference_number: string; error_type: string; predicted: string | null; actual: string | null; description: string; status: string; reporter_id: string | null; created_at: string; updated_at: string }> = [];
  for (let offset = 0; ; offset += 1000) {
    let query = access.account.supabase
      .from('error_reports')
      .select('id,reference_number,error_type,predicted,actual,description,status,reporter_id,created_at,updated_at')
      .order('created_at', { ascending: false });
    if (status !== 'all') query = query.eq('status', status);
    if (type !== 'all') query = query.eq('error_type', type);
    const { data, error } = await query.range(offset, offset + 999);
    if (error) return { reports: [], error: 'Reported errors could not be loaded.' };
    allRows.push(...((data ?? []) as typeof allRows));
    if (!data || data.length < 1000) break;
  }
  const needle = search.trim().toLowerCase();
  const filteredData = allRows.filter((row) => !needle || [row.reference_number, row.description, row.predicted ?? '', row.actual ?? ''].some((value) => value.toLowerCase().includes(needle)));
  const reporterIds = [...new Set(filteredData.map((row) => row.reporter_id).filter(Boolean))] as string[];
  const names = new Map<string, { full_name: string; role: string }>();
  if (reporterIds.length) {
    const { data: profiles } = await access.account.supabase.from('profiles').select('id,full_name,role').in('id', reporterIds);
    for (const profile of profiles ?? []) names.set(profile.id, { full_name: profile.full_name, role: profile.role });
  }
  return {
    reports: filteredData.map((row) => ({ ...row, reporter: row.reporter_id ? names.get(row.reporter_id) ?? null : null })),
    error: null as string | null,
  };
}
