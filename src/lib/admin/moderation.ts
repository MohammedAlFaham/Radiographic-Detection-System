import 'server-only';

import { requireAdminAccount } from '@/lib/admin/guard';

export async function getAdminModerationData() {
  const access = await requireAdminAccount();
  if (!access.allowed) return { posts: [], comments: [], reports: [], error: access.message };
  const db = access.account.supabase;
  const posts: Array<{ id: string; title: string; category: string; body: string; combination_tag: string | null; confirmation_count: number; helpful_count: number; hidden: boolean; pinned: boolean; important_limitation: boolean; created_at: string; author_id: string | null }> = [];
  const comments: Array<{ id: string; post_id: string; parent_comment_id: string | null; body: string; hidden: boolean; created_at: string; author_id: string | null }> = [];
  const reports: Array<{ id: string; post_id: string | null; comment_id: string | null; reason: string; note: string | null; status: string; reporter_id: string; created_at: string }> = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from('posts').select('id,title,category,body,combination_tag,confirmation_count,helpful_count,hidden,pinned,important_limitation,created_at,author_id').order('created_at', { ascending: false }).range(offset, offset + 999);
    if (error) return { posts: [], comments: [], reports: [], error: 'Moderation data could not be loaded.' };
    posts.push(...((data ?? []) as typeof posts));
    if (!data || data.length < 1000) break;
  }
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from('comments').select('id,post_id,parent_comment_id,body,hidden,created_at,author_id').order('created_at', { ascending: false }).range(offset, offset + 999);
    if (error) return { posts: [], comments: [], reports: [], error: 'Moderation data could not be loaded.' };
    comments.push(...((data ?? []) as typeof comments));
    if (!data || data.length < 1000) break;
  }
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from('content_reports').select('id,post_id,comment_id,reason,note,status,reporter_id,created_at').order('created_at', { ascending: false }).range(offset, offset + 999);
    if (error) return { posts: [], comments: [], reports: [], error: 'Moderation data could not be loaded.' };
    reports.push(...((data ?? []) as typeof reports));
    if (!data || data.length < 1000) break;
  }
  const postCount = new Map<string, number>();
  const commentCount = new Map<string, number>();
  for (const item of reports) {
    if (item.post_id) postCount.set(item.post_id, (postCount.get(item.post_id) ?? 0) + 1);
    if (item.comment_id) commentCount.set(item.comment_id, (commentCount.get(item.comment_id) ?? 0) + 1);
  }
  const authorIds = [...new Set([
    ...posts.map((row) => row.author_id),
    ...comments.map((row) => row.author_id),
  ].filter(Boolean))] as string[];
  const authorNames = new Map<string, string>();
  if (authorIds.length) {
    const { data } = await db.from('profiles').select('id,full_name').in('id', authorIds);
    for (const profile of data ?? []) authorNames.set(profile.id, profile.full_name);
  }
  const postById = new Map(posts.map((post) => [post.id, post]));
  const commentById = new Map(comments.map((comment) => [comment.id, comment]));
  return {
    posts: posts.map((post) => ({ ...post, report_count: postCount.get(post.id) ?? 0, author_name: post.author_id ? authorNames.get(post.author_id) ?? 'Deleted user' : 'Deleted user' })),
    comments: comments.map((comment) => ({ ...comment, report_count: commentCount.get(comment.id) ?? 0, author_name: comment.author_id ? authorNames.get(comment.author_id) ?? 'Deleted user' : 'Deleted user' })),
    reports: reports.map((report) => {
      const post = report.post_id ? postById.get(report.post_id) : null;
      const comment = report.comment_id ? commentById.get(report.comment_id) : null;
      const parentPost = comment ? postById.get(comment.post_id) : null;
      return {
        ...report,
        target_kind: post ? 'post' as const : 'comment' as const,
        target_id: post?.id ?? comment?.id ?? '',
        target_title: post?.title ?? parentPost?.title ?? 'Discussion',
        target_text: post?.body ?? comment?.body ?? 'Content no longer available.',
        target_hidden: post?.hidden ?? comment?.hidden ?? false,
        target_pinned: post?.pinned ?? false,
        target_important: post?.important_limitation ?? false,
      };
    }),
    error: null as string | null,
  };
}
