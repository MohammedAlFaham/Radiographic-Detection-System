import 'server-only';

import { requireAdminAccount } from '@/lib/admin/guard';
import type { AdminArticle, AdminUser } from '@/lib/admin/types';
import { getCurrentAccount } from '@/lib/supabase/account';
import { fetchAllSupabasePages } from '@/lib/supabase/pagination';

export async function getAdminUsers(search = '', filter = 'all', pageNumber = 1) {
  const access = await requireAdminAccount();
  if (!access.allowed) return { users: [] as AdminUser[], error: access.message };
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? Math.min(pageNumber, 100000) : 1;
  const offset = (page - 1) * 100;
  const [{ data, error }, { data: moreRows, error: moreError }] = await Promise.all([
    access.account.supabase.rpc('admin_list_users', { p_search: search || null, p_filter: filter, p_limit: 100, p_offset: offset }),
    access.account.supabase.rpc('admin_list_users', { p_search: search || null, p_filter: filter, p_limit: 1, p_offset: offset + 100 }),
  ]);
  if (error || moreError) return { users: [] as AdminUser[], hasMore: false, page, error: 'Users could not be loaded.' };
  return { users: (data ?? []) as AdminUser[], hasMore: Boolean(moreRows?.length), page, error: null as string | null };
}

export async function getAdminArticles(includeDrafts = true) {
  const access = await requireAdminAccount();
  if (!access.allowed) return { articles: [] as AdminArticle[], error: access.message };
  const articles: AdminArticle[] = [];
  for (let offset = 0; ; offset += 1000) {
    let query = access.account.supabase
      .from('articles')
      .select('id,title,slug,summary,body,category,read_time_minutes,published,created_at,updated_at')
      .order('updated_at', { ascending: false });
    if (!includeDrafts) query = query.eq('published', true);
    const { data, error } = await query.range(offset, offset + 999);
    if (error) return { articles: [] as AdminArticle[], error: 'Knowledge Hub articles could not be loaded.' };
    articles.push(...((data ?? []) as AdminArticle[]));
    if (!data || data.length < 1000) break;
  }
  return { articles, error: null as string | null };
}

export async function getPublishedArticles(search = '', category = 'all') {
  const access = await requireAdminAccount();
  if (!access.allowed) return { articles: [] as AdminArticle[], error: access.message };
  let query = access.account.supabase
    .from('articles')
    .select('id,title,slug,summary,body,category,read_time_minutes,published,created_at,updated_at')
    .eq('published', true)
    .order('created_at', { ascending: false });
  if (category !== 'all') query = query.eq('category', category);
  if (search.trim()) query = query.or(`title.ilike.%${search.trim()}%,summary.ilike.%${search.trim()}%`);
  const result = await fetchAllSupabasePages<AdminArticle>((from, to) => query.range(from, to));
  if (result.error) return { articles: [] as AdminArticle[], error: 'Articles could not be loaded.' };
  return { articles: result.data, error: null as string | null };
}

export async function getAdminArticleById(id: string) {
  const access = await requireAdminAccount();
  if (!access.allowed) return { article: null as AdminArticle | null, error: access.message };
  const { data, error } = await access.account.supabase
    .from('articles')
    .select('id,title,slug,summary,body,category,read_time_minutes,published,created_at,updated_at')
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return { article: null as AdminArticle | null, error: 'Article not found.' };
  return { article: data as AdminArticle, error: null as string | null };
}

export async function getPortalArticles(search = '', category = 'all') {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile || account.profile.suspended || account.profile.is_admin) {
    return { articles: [] as AdminArticle[], error: 'Access denied' };
  }
  let query = account.supabase
    .from('articles')
    .select('id,title,slug,summary,body,category,read_time_minutes,published,created_at,updated_at')
    .eq('published', true)
    .order('created_at', { ascending: false });
  if (category !== 'all') query = query.eq('category', category);
  const result = await fetchAllSupabasePages<AdminArticle>((from, to) => query.range(from, to));
  if (result.error) return { articles: [] as AdminArticle[], error: 'Articles could not be loaded.' };
  const needle = search.trim().toLowerCase();
  const filtered = result.data.filter((article) => !needle || article.title.toLowerCase().includes(needle) || article.summary.toLowerCase().includes(needle));
  return { articles: filtered, error: null as string | null };
}

export async function getPortalArticleBySlug(slug: string) {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile || account.profile.suspended || account.profile.is_admin) {
    return { article: null as AdminArticle | null, error: 'Access denied' };
  }
  const { data, error } = await account.supabase
    .from('articles')
    .select('id,title,slug,summary,body,category,read_time_minutes,published,created_at,updated_at')
    .eq('slug', slug).eq('published', true).maybeSingle();
  if (error || !data) return { article: null as AdminArticle | null, error: 'This article could not be found.' };
  return { article: data as AdminArticle, error: null as string | null };
}
