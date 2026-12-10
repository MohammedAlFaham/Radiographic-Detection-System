import 'server-only';

import { getCurrentAccount, getAvatarImageUrl } from '@/lib/supabase/account';
import { chunkValues, fetchAllSupabasePages } from '@/lib/supabase/pagination';
import type {
  DiscussionAuthor,
  DiscussionComment,
  DiscussionPost,
  DiscussionTrending,
} from '@/lib/discussions/types';

const EMPTY_TRENDING: DiscussionTrending = {
  mostDiscussed: [],
  mostUpvoted: [],
  mostConfirmed: [],
  frequentlyReportedCombinations: [],
};

const RELATION_BATCH_SIZE = 100;
type CurrentAccount = NonNullable<Awaited<ReturnType<typeof getCurrentAccount>>>;
type PortalSupabaseClient = CurrentAccount['supabase'];

type RawProfile = {
  id: string;
  full_name: string;
  username: string;
  role: string;
  designation: string;
  verification_status: 'unverified' | 'verified_doctor' | 'verified_nurse';
  avatar_path: string | null;
};

type PostRow = {
  id: string;
  author_id: string | null;
  title: string;
  category: DiscussionPost['category'];
  condition_seen: DiscussionPost['conditionSeen'];
  extra_disease: string | null;
  combination_tag: string | null;
  body: string;
  hidden: boolean;
  pinned: boolean;
  important_limitation: boolean;
  confirmation_count: number;
  helpful_count: number;
  created_at: string;
};

type CommentRow = {
  id: string;
  post_id: string;
  author_id: string | null;
  parent_comment_id: string | null;
  body: string;
  created_at: string;
};

type ReactionRow = { post_id: string };

function mapAuthor(profile: RawProfile | undefined | null): DiscussionAuthor | null {
  if (!profile) return null;
  return {
    id: profile.id,
    fullName: profile.full_name,
    username: profile.username,
    role: profile.role,
    designation: profile.designation,
    verificationStatus: profile.verification_status,
    avatarUrl: getAvatarImageUrl(profile.avatar_path),
  };
}

async function fetchComments(supabase: PortalSupabaseClient, postIds: string[]) {
  const comments: CommentRow[] = [];
  for (const ids of chunkValues(postIds, RELATION_BATCH_SIZE)) {
    const page = await fetchAllSupabasePages<CommentRow>((from, to) => supabase
      .from('comments')
      .select('id, post_id, author_id, parent_comment_id, body, created_at')
      .in('post_id', ids)
      .order('created_at', { ascending: true })
      .range(from, to));
    if (page.error) return { data: [] as CommentRow[], error: page.error };
    comments.push(...page.data);
  }
  return { data: comments, error: null };
}

async function fetchUserReactions(
  supabase: PortalSupabaseClient,
  table: 'post_confirmations' | 'post_upvotes',
  postIds: string[],
  userId: string,
) {
  const reactions: ReactionRow[] = [];
  for (const ids of chunkValues(postIds, RELATION_BATCH_SIZE)) {
    const page = await fetchAllSupabasePages<ReactionRow>((from, to) => supabase
      .from(table)
      .select('post_id')
      .eq('user_id', userId)
      .in('post_id', ids)
      .range(from, to));
    if (page.error) return { data: [] as ReactionRow[], error: page.error };
    reactions.push(...page.data);
  }
  return { data: reactions, error: null };
}

async function fetchProfiles(supabase: PortalSupabaseClient, ids: string[]) {
  const profiles: RawProfile[] = [];
  for (const group of chunkValues(ids, RELATION_BATCH_SIZE)) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, username, role, designation, verification_status, avatar_path')
      .in('id', group);
    if (error) return { data: [] as RawProfile[], error };
    profiles.push(...((data ?? []) as RawProfile[]));
  }
  return { data: profiles, error: null };
}

function mapPostRows(
  postRows: PostRow[],
  rawComments: CommentRow[],
  profileMap: Map<string, RawProfile>,
  confirmations: ReactionRow[],
  upvotes: ReactionRow[],
): DiscussionPost[] {
  const author = (id: string | null) => id ? mapAuthor(profileMap.get(id)) : null;
  const commentsByPost = new Map<string, DiscussionComment[]>();
  rawComments.forEach((comment) => {
    const mapped: DiscussionComment = {
      id: comment.id,
      postId: comment.post_id,
      authorId: comment.author_id,
      parentCommentId: comment.parent_comment_id,
      body: comment.body,
      createdAt: comment.created_at,
      author: author(comment.author_id),
    };
    const list = commentsByPost.get(comment.post_id) ?? [];
    list.push(mapped);
    commentsByPost.set(comment.post_id, list);
  });

  const myConfirmations = new Set(confirmations.map((row) => row.post_id));
  const myUpvotes = new Set(upvotes.map((row) => row.post_id));
  return postRows.map((post) => ({
    id: post.id,
    authorId: post.author_id,
    title: post.title,
    category: post.category,
    conditionSeen: post.condition_seen,
    extraDisease: post.extra_disease,
    combinationTag: post.combination_tag,
    body: post.body,
    hidden: post.hidden,
    pinned: post.pinned,
    importantLimitation: post.important_limitation,
    confirmationCount: post.confirmation_count,
    helpfulCount: post.helpful_count,
    createdAt: post.created_at,
    author: author(post.author_id),
    comments: commentsByPost.get(post.id) ?? [],
    confirmedByMe: myConfirmations.has(post.id),
    helpfulByMe: myUpvotes.has(post.id),
  }));
}

export async function getDiscussionsPageData() {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile || account.profile.suspended) {
    return { posts: [] as DiscussionPost[], trending: EMPTY_TRENDING, error: 'Your portal session is not available.', currentUserId: '', trendError: null as string | null };
  }

  const supabase = account.supabase;
  const [postsResult, trendingResult] = await Promise.all([
    fetchAllSupabasePages<PostRow>((from, to) => supabase
      .from('posts')
      .select('id, author_id, title, category, condition_seen, extra_disease, combination_tag, body, hidden, pinned, important_limitation, confirmation_count, helpful_count, created_at')
      .order('pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, to)),
    supabase.rpc('get_discussion_trending'),
  ]);

  if (postsResult.error) {
    return { posts: [] as DiscussionPost[], trending: EMPTY_TRENDING, error: 'Discussions could not be loaded. Check your database migrations and try again.', currentUserId: account.user.id, trendError: null as string | null };
  }

  const postRows = postsResult.data;
  const postIds = postRows.map((post) => post.id);
  const [commentsResult, confirmationsResult, upvotesResult] = await Promise.all([
    fetchComments(supabase, postIds),
    fetchUserReactions(supabase, 'post_confirmations', postIds, account.user.id),
    fetchUserReactions(supabase, 'post_upvotes', postIds, account.user.id),
  ]);

  if (commentsResult.error || confirmationsResult.error || upvotesResult.error) {
    return { posts: [] as DiscussionPost[], trending: EMPTY_TRENDING, error: 'Discussion activity could not be loaded. Please try again.', currentUserId: account.user.id, trendError: null as string | null };
  }

  const rawComments = commentsResult.data;
  const authorIds = new Set<string>();
  postRows.forEach((post) => { if (post.author_id) authorIds.add(post.author_id); });
  rawComments.forEach((comment) => { if (comment.author_id) authorIds.add(comment.author_id); });
  const profilesResult = await fetchProfiles(supabase, [...authorIds]);
  if (profilesResult.error) {
    return { posts: [] as DiscussionPost[], trending: EMPTY_TRENDING, error: 'Discussion author details could not be loaded. Please try again.', currentUserId: account.user.id, trendError: null as string | null };
  }
  const profileMap = new Map(profilesResult.data.map((profile) => [profile.id, profile]));
  const posts = mapPostRows(postRows, rawComments, profileMap, confirmationsResult.data, upvotesResult.data);

  let trending = EMPTY_TRENDING;
  let trendError: string | null = null;
  if (trendingResult.error) {
    trendError = 'Apply migration 010 to enable the live Trending panel.';
  } else if (trendingResult.data && typeof trendingResult.data === 'object') {
    const value = trendingResult.data as Partial<DiscussionTrending>;
    trending = {
      mostDiscussed: Array.isArray(value.mostDiscussed) ? value.mostDiscussed : [],
      mostUpvoted: Array.isArray(value.mostUpvoted) ? value.mostUpvoted : [],
      mostConfirmed: Array.isArray(value.mostConfirmed) ? value.mostConfirmed : [],
      frequentlyReportedCombinations: Array.isArray(value.frequentlyReportedCombinations) ? value.frequentlyReportedCombinations : [],
    };
  }

  return { posts, trending, error: null as string | null, trendError, currentUserId: account.user.id };
}

export async function getMyDiscussionPosts() {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile || account.profile.suspended) {
    return { posts: [] as DiscussionPost[], error: 'Your portal session is not available.', currentUserId: '' };
  }
  const supabase = account.supabase;
  const postsResult = await fetchAllSupabasePages<PostRow>((from, to) => supabase
    .from('posts')
    .select('id, author_id, title, category, condition_seen, extra_disease, combination_tag, body, hidden, pinned, important_limitation, confirmation_count, helpful_count, created_at')
    .eq('author_id', account.user.id)
    .order('created_at', { ascending: false })
    .range(from, to));
  if (postsResult.error) return { posts: [] as DiscussionPost[], error: 'Your posts could not be loaded.', currentUserId: account.user.id };

  const postRows = postsResult.data;
  const postIds = postRows.map((row) => row.id);
  const [commentsResult, confirmationsResult, upvotesResult] = await Promise.all([
    fetchComments(supabase, postIds),
    fetchUserReactions(supabase, 'post_confirmations', postIds, account.user.id),
    fetchUserReactions(supabase, 'post_upvotes', postIds, account.user.id),
  ]);
  if (commentsResult.error || confirmationsResult.error || upvotesResult.error) {
    return { posts: [] as DiscussionPost[], error: 'Your discussion activity could not be loaded.', currentUserId: account.user.id };
  }
  const comments = commentsResult.data;
  const authorIds = new Set<string>([account.user.id]);
  comments.forEach((comment) => { if (comment.author_id) authorIds.add(comment.author_id); });
  const profileRows = await fetchProfiles(supabase, [...authorIds]);
  if (profileRows.error) return { posts: [] as DiscussionPost[], error: 'Discussion author details could not be loaded.', currentUserId: account.user.id };
  const profileMap = new Map(profileRows.data.map((profile) => [profile.id, profile]));

  return {
    error: null as string | null,
    posts: mapPostRows(postRows, comments, profileMap, confirmationsResult.data, upvotesResult.data),
    currentUserId: account.user.id,
  };
}
