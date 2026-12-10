'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getCurrentAccount } from '@/lib/supabase/account';
import { containsLikelyPatientData, PATIENT_DATA_WARNING } from '@/lib/discussions/privacy';
import { DISCUSSION_CATEGORIES } from '@/lib/discussions/types';

export type DiscussionActionResult = { success: true; id?: string } | { success: false; error: string };

const postSchema = z.object({
  title: z.string().trim().min(5).max(180),
  category: z.enum(DISCUSSION_CATEGORIES),
  conditionSeen: z.enum(['COVID-19', 'Pneumonia', 'TB', 'Other']).nullable(),
  extraDisease: z.string().trim().max(160).nullable(),
  combinationTag: z.string().trim().max(160).nullable(),
  body: z.string().trim().min(10).max(12000),
});
const commentSchema = z.object({
  postId: z.string().uuid(),
  parentCommentId: z.string().uuid().nullable(),
  body: z.string().trim().min(1).max(5000),
});
const reportSchema = z.object({
  itemType: z.enum(['post', 'comment']),
  itemId: z.string().uuid(),
  reason: z.enum(['Contains patient information', 'Inappropriate', 'Spam', 'Misinformation', 'Other']),
  note: z.string().trim().max(2000).nullable(),
});

async function activePortalAccount() {
  const account = await getCurrentAccount();
  if (!account?.user || !account.profile) return { error: 'Please sign in with a confirmed account to continue.' } as const;
  if (account.profile.suspended) return { error: 'This account is suspended. Portal actions are unavailable.' } as const;
  if (account.profile.is_admin) return { error: 'Use the Admin Console for administrative actions.' } as const;
  return { account } as const;
}

function hasPatientData(values: Array<string | null | undefined>) {
  return values.some((value) => Boolean(value && containsLikelyPatientData(value)));
}

function databaseError(message: string) {
  if (/duplicate key|unique constraint/i.test(message)) return 'You have already performed this action on this item.';
  if (/hourly limit reached/i.test(message)) return 'You have reached the hourly submission limit. Please try again later.';
  if (/personal or patient-identifying|patient-identifying|patient information/i.test(message)) return PATIENT_DATA_WARNING;
  if (/confirmed, active account|required.*active/i.test(message)) return 'An active, email-confirmed account is required.';
  if (/row-level security|permission denied|not allowed/i.test(message)) return 'This action is not permitted for your account.';
  return 'The request could not be completed. Please try again.';
}

export async function createDiscussionPost(input: unknown): Promise<DiscussionActionResult> {
  const checked = postSchema.safeParse(input);
  if (!checked.success) return { success: false, error: 'Check the required fields and try again.' };
  const values = checked.data;
  if (hasPatientData([values.title, values.extraDisease, values.combinationTag, values.body])) {
    return { success: false, error: PATIENT_DATA_WARNING };
  }
  const access = await activePortalAccount();
  if ('error' in access) return { success: false, error: access.error };

  const { data, error } = await access.account.supabase
    .from('posts')
    .insert({
      title: values.title,
      category: values.category,
      condition_seen: values.conditionSeen,
      extra_disease: values.extraDisease || null,
      combination_tag: values.combinationTag || null,
      body: values.body,
    })
    .select('id')
    .single();

  if (error) return { success: false, error: databaseError(error.message) };
  revalidatePath('/portal/discussions');
  revalidatePath('/portal/my-posts');
  return { success: true, id: data.id };
}

export async function createDiscussionComment(input: unknown): Promise<DiscussionActionResult> {
  const checked = commentSchema.safeParse(input);
  if (!checked.success) return { success: false, error: 'Enter a comment before submitting.' };
  if (containsLikelyPatientData(checked.data.body)) return { success: false, error: PATIENT_DATA_WARNING };
  const access = await activePortalAccount();
  if ('error' in access) return { success: false, error: access.error };

  const { data, error } = await access.account.supabase
    .from('comments')
    .insert({ post_id: checked.data.postId, parent_comment_id: checked.data.parentCommentId, body: checked.data.body })
    .select('id')
    .single();
  if (error) return { success: false, error: databaseError(error.message) };
  revalidatePath('/portal/discussions');
  revalidatePath('/portal/my-posts');
  return { success: true, id: data.id };
}

export async function toggleDiscussionAction(postId: string, action: 'confirm' | 'helpful'): Promise<DiscussionActionResult> {
  if (!z.string().uuid().safeParse(postId).success) return { success: false, error: 'Invalid discussion.' };
  const access = await activePortalAccount();
  if ('error' in access) return { success: false, error: access.error };
  const userId = access.account.user.id;
  const table = action === 'confirm' ? 'post_confirmations' : 'post_upvotes';
  const { data: existing, error: readError } = await access.account.supabase
    .from(table)
    .select('id')
    .eq('post_id', postId)
    .eq('user_id', userId)
    .maybeSingle();
  if (readError) return { success: false, error: databaseError(readError.message) };

  const result = existing
    ? await access.account.supabase.from(table).delete().eq('id', existing.id)
    : await access.account.supabase.from(table).insert({ post_id: postId });
  if (result.error) return { success: false, error: databaseError(result.error.message) };
  revalidatePath('/portal/discussions');
  revalidatePath('/portal/my-posts');
  return { success: true };
}

export async function reportDiscussionItem(input: unknown): Promise<DiscussionActionResult> {
  const checked = reportSchema.safeParse(input);
  if (!checked.success) return { success: false, error: 'Choose a report reason and try again.' };
  if (hasPatientData([checked.data.note])) return { success: false, error: PATIENT_DATA_WARNING };
  const access = await activePortalAccount();
  if ('error' in access) return { success: false, error: access.error };

  const target = checked.data.itemType === 'post'
    ? { post_id: checked.data.itemId, comment_id: null }
    : { post_id: null, comment_id: checked.data.itemId };
  const { error } = await access.account.supabase.from('content_reports').insert({
    ...target,
    reason: checked.data.reason,
    note: checked.data.note || null,
  });
  if (error) return { success: false, error: databaseError(error.message) };
  revalidatePath('/portal/discussions');
  return { success: true };
}

export async function deleteDiscussionItem(itemType: 'post' | 'comment', id: string): Promise<DiscussionActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { success: false, error: 'Invalid item.' };
  const access = await activePortalAccount();
  if ('error' in access) return { success: false, error: access.error };
  const table = itemType === 'post' ? 'posts' : 'comments';
  const { error } = await access.account.supabase.from(table).delete().eq('id', id);
  if (error) return { success: false, error: databaseError(error.message) };
  revalidatePath('/portal/discussions');
  revalidatePath('/portal/my-posts');
  return { success: true };
}
