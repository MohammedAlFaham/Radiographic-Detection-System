import 'server-only';

import { requireAdminAccount } from '@/lib/admin/guard';

function monthLabel(value: string) {
  const date = new Date(value);
  return new Intl.DateTimeFormat('en', { month: 'short', year: '2-digit' }).format(date);
}

export async function getAdminOverview() {
  const access = await requireAdminAccount();
  if (!access.allowed) return { error: access.message, counts: null, reportsByType: [], discussionsByMonth: [], topCombinationTags: [], recentActions: [] };
  const db = access.account.supabase;
  const [users, verified, discussions, comments, errorReports, pendingReports, contentReports, reviews] = await Promise.all([
    db.from('profiles').select('id', { count: 'exact', head: true }),
    db.from('profiles').select('id', { count: 'exact', head: true }).in('verification_status', ['verified_doctor', 'verified_nurse']),
    db.from('posts').select('id', { count: 'exact', head: true }),
    db.from('comments').select('id', { count: 'exact', head: true }),
    db.from('error_reports').select('id', { count: 'exact', head: true }),
    db.from('error_reports').select('id', { count: 'exact', head: true }).in('status', ['New', 'Under review']),
    db.from('content_reports').select('id', { count: 'exact', head: true }).eq('status', 'Open'),
    db.from('scan_reviews').select('id', { count: 'exact', head: true }),
  ]);
  if ([users, verified, discussions, comments, errorReports, pendingReports, contentReports, reviews].some((result) => result.error)) {
    return { error: 'The overview could not be loaded.', counts: null, reportsByType: [], discussionsByMonth: [], topCombinationTags: [], recentActions: [] };
  }

  const auditRows = await db.from('audit_log').select('id,admin_id,action,target_table,target_id,details,created_at').order('created_at', { ascending: false }).limit(10);
  const auditActorIds = [...new Set((auditRows.data ?? []).map((row) => row.admin_id).filter(Boolean))] as string[];
  const auditActorNames = new Map<string, string>();
  for (let offset = 0; offset < auditActorIds.length; offset += 500) {
    const batch = auditActorIds.slice(offset, offset + 500);
    const profiles = await db.from('profiles').select('id,full_name').in('id', batch);
    for (const profile of profiles.data ?? []) auditActorNames.set(profile.id, profile.full_name);
  }
  const reportRows: { error_type: string; created_at: string }[] = [];
  const postRows: { created_at: string; combination_tag: string | null; confirmation_count: number }[] = [];
  for (let offset = 0; ; offset += 1000) {
    const result = await db.from('error_reports').select('error_type,created_at').order('created_at', { ascending: false }).range(offset, offset + 999);
    if (result.error) return { error: 'The overview charts could not be loaded.', counts: null, reportsByType: [], discussionsByMonth: [], topCombinationTags: [], recentActions: [] };
    reportRows.push(...(result.data ?? []));
    if (!result.data || result.data.length < 1000) break;
  }
  for (let offset = 0; ; offset += 1000) {
    const result = await db.from('posts').select('created_at,combination_tag,confirmation_count').order('created_at', { ascending: false }).range(offset, offset + 999);
    if (result.error) return { error: 'The overview charts could not be loaded.', counts: null, reportsByType: [], discussionsByMonth: [], topCombinationTags: [], recentActions: [] };
    postRows.push(...(result.data ?? []));
    if (!result.data || result.data.length < 1000) break;
  }

  const reportTypes = new Map<string, number>();
  for (const row of reportRows) reportTypes.set(row.error_type, (reportTypes.get(row.error_type) ?? 0) + 1);
  const discussionsMonths = new Map<string, number>();
  const combinationTags = new Map<string, number>();
  for (const row of postRows) {
    const label = monthLabel(row.created_at);
    discussionsMonths.set(label, (discussionsMonths.get(label) ?? 0) + 1);
    if (row.combination_tag) combinationTags.set(row.combination_tag, (combinationTags.get(row.combination_tag) ?? 0) + (row.confirmation_count ?? 0));
  }
  const recentActions = (auditRows.data ?? []).map((row) => ({
    id: row.id,
    actor: row.admin_id === access.account.user.id ? 'You' : row.admin_id ? auditActorNames.get(row.admin_id) ?? 'Admin' : 'System',
    action: row.action,
    target: `${row.target_table}${row.target_id ? ` · ${row.target_id}` : ''}`,
    created_at: row.created_at,
  }));

  return {
    error: null as string | null,
    counts: {
      registeredUsers: users.count ?? 0,
      verifiedUsers: verified.count ?? 0,
      discussions: discussions.count ?? 0,
      comments: comments.count ?? 0,
      errorReports: errorReports.count ?? 0,
      pendingReports: pendingReports.count ?? 0,
      contentReports: contentReports.count ?? 0,
      doctorReviews: reviews.count ?? 0,
    },
    reportsByType: [...reportTypes].map(([type, count]) => ({ type, count })),
    discussionsByMonth: [...discussionsMonths].slice(0, 12).reverse().map(([month, count]) => ({ month, count })),
    topCombinationTags: [...combinationTags].map(([tag, confirmations]) => ({ tag, confirmations })).sort((a, b) => b.confirmations - a.confirmations).slice(0, 8),
    recentActions,
  };
}
