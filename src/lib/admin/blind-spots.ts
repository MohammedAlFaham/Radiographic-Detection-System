import 'server-only';

import { requireAdminAccount } from '@/lib/admin/guard';

type PostRow = { id: string; title: string; category: string; combination_tag: string | null; confirmation_count: number; created_at: string };
type ReportRow = { post_id: string | null; reason: string; status: string };

export async function getAdminBlindSpots() {
  const access = await requireAdminAccount();
  if (!access.allowed) return { observations: [], combinations: [], error: access.message };
  const db = access.account.supabase;
  const posts: PostRow[] = [];
  const reports: ReportRow[] = [];
  for (let offset = 0; ; offset += 1000) {
    const result = await db.from('posts').select('id,title,category,combination_tag,confirmation_count,created_at').order('confirmation_count', { ascending: false }).range(offset, offset + 999);
    if (result.error) return { observations: [], combinations: [], error: 'Blind-spot data could not be loaded.' };
    posts.push(...((result.data ?? []) as PostRow[]));
    if (!result.data || result.data.length < 1000) break;
  }
  for (let offset = 0; ; offset += 1000) {
    const result = await db.from('content_reports').select('post_id,reason,status').eq('status', 'Open').not('post_id', 'is', null).range(offset, offset + 999);
    if (result.error) return { observations: [], combinations: [], error: 'Blind-spot data could not be loaded.' };
    reports.push(...((result.data ?? []) as ReportRow[]));
    if (!result.data || result.data.length < 1000) break;
  }
  const counts = new Map<string, number>();
  for (const row of reports) if (row.post_id) counts.set(row.post_id, (counts.get(row.post_id) ?? 0) + 1);
  const tagStats = new Map<string, { reports: number; confirmations: number }>();
  for (const post of posts) {
    if (!post.combination_tag) continue;
    const item = tagStats.get(post.combination_tag) ?? { reports: 0, confirmations: 0 };
    item.reports += counts.get(post.id) ?? 0;
    item.confirmations += post.confirmation_count ?? 0;
    tagStats.set(post.combination_tag, item);
  }
  return {
    observations: posts.filter((post) => (post.confirmation_count ?? 0) > 0).slice(0, 100),
    combinations: [...tagStats].map(([tag, values]) => ({ tag, ...values })).sort((a, b) => b.reports - a.reports || b.confirmations - a.confirmations),
    error: null as string | null,
  };
}
