'use server';

import 'server-only';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdminAccount } from '@/lib/admin/guard';
import type { AdminActionResult } from '@/lib/admin/types';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

const uuidSchema = z.string().uuid();
const errorStatusSchema = z.enum(['New', 'Under review', 'Confirmed limitation', 'Resolved', 'Added to improvement backlog']);
const articleCategorySchema = z.enum(['AI Limitations', 'Disease Combinations', 'Model Information', 'Responsible Use of AI']);

function revalidateAdminPaths() {
  for (const path of ['/admin', '/admin/reports', '/admin/moderation', '/admin/users', '/admin/blind-spots', '/admin/knowledge', '/admin/audit', '/portal/knowledge']) revalidatePath(path);
}

export async function updateAdminErrorReportStatus(formData: FormData): Promise<AdminActionResult> {
  const access = await requireAdminAccount();
  if (!access.allowed) return { success: false, message: 'Access denied' };
  const id = uuidSchema.safeParse(formData.get('id'));
  const status = errorStatusSchema.safeParse(formData.get('status'));
  if (!id.success || !status.success) return { success: false, message: 'Invalid report update.' };
  const { error } = await access.account.supabase.from('error_reports').update({ status: status.data }).eq('id', id.data);
  if (error) return { success: false, message: 'The report status could not be updated.' };
  // The database trigger logs the mutation and notifies the reporter.
  revalidatePath('/admin/reports');
  revalidatePath('/portal/my-reports');
  revalidatePath('/portal/notifications');
  return { success: true, message: 'Report status updated.' };
}

export async function dismissContentReport(formData: FormData): Promise<AdminActionResult> {
  const access = await requireAdminAccount();
  if (!access.allowed) return { success: false, message: 'Access denied' };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { success: false, message: 'Invalid content report.' };
  const { error } = await access.account.supabase.from('content_reports').update({ status: 'Dismissed' }).eq('id', id.data);
  if (error) return { success: false, message: 'The content report could not be approved.' };
  revalidatePath('/admin/moderation');
  return { success: true, message: 'Report dismissed.' };
}

export async function moderateDiscussionItem(formData: FormData): Promise<AdminActionResult> {
  const access = await requireAdminAccount();
  if (!access.allowed) return { success: false, message: 'Access denied' };
  const kind = z.enum(['post', 'comment']).safeParse(formData.get('kind'));
  const id = uuidSchema.safeParse(formData.get('id'));
  const action = z.enum(['hide', 'delete', 'pin', 'unpin', 'important']).safeParse(formData.get('action'));
  if (!kind.success || !id.success || !action.success) return { success: false, message: 'Invalid moderation action.' };

  if (action.data === 'delete') {
    const { error } = await access.account.supabase.from(kind.data === 'post' ? 'posts' : 'comments').delete().eq('id', id.data);
    if (error) return { success: false, message: 'The item could not be deleted.' };
  } else if (kind.data === 'post') {
    const update = action.data === 'hide' ? { hidden: true }
      : action.data === 'pin' ? { pinned: true }
      : action.data === 'unpin' ? { pinned: false }
      : { important_limitation: true };
    const { error } = await access.account.supabase.from('posts').update(update).eq('id', id.data);
    if (error) return { success: false, message: 'The discussion could not be updated.' };
  } else {
    if (action.data !== 'hide') return { success: false, message: 'That action is available only for discussions.' };
    const { error } = await access.account.supabase.from('comments').update({ hidden: true }).eq('id', id.data);
    if (error) return { success: false, message: 'The comment could not be hidden.' };
  }

  revalidatePath('/admin/moderation');
  revalidatePath('/portal/discussions');
  revalidatePath('/portal/my-posts');
  revalidatePath('/portal/notifications');
  return { success: true, message: 'Moderation action completed.' };
}

export async function updateAdminUser(formData: FormData): Promise<AdminActionResult> {
  const access = await requireAdminAccount();
  if (!access.allowed) return { success: false, message: 'Access denied' };
  const id = uuidSchema.safeParse(formData.get('id'));
  const action = z.enum(['verify_doctor', 'verify_nurse', 'remove_verification', 'suspend', 'reactivate', 'make_admin', 'remove_admin', 'remove_photo']).safeParse(formData.get('action'));
  if (!id.success || !action.success) return { success: false, message: 'Invalid user action.' };
  if (id.data === access.account.user.id && ['suspend', 'remove_admin'].includes(action.data)) {
    return { success: false, message: 'You cannot suspend yourself or remove your own administrator access.' };
  }

  if (action.data === 'remove_photo') {
    // Read only the public profile's object path; private contact details are not involved.
    const { data: target, error: lookupError } = await access.account.supabase.from('profiles').select('avatar_path').eq('id', id.data).maybeSingle();
    if (lookupError || !target) return { success: false, message: 'User details could not be loaded.' };
    if (target.avatar_path) {
      const pathPattern = new RegExp(`^${id.data}/[0-9a-f-]{36}\\.webp$`, 'i');
      if (!pathPattern.test(target.avatar_path)) return { success: false, message: 'The stored photo path is invalid.' };
      try {
        const admin = createSupabaseAdminClient();
        const { error: storageError } = await admin.storage.from('avatars').remove([target.avatar_path]);
        if (storageError) return { success: false, message: 'The profile photo could not be removed from storage.' };
      } catch {
        return { success: false, message: 'Server-side avatar storage is not configured.' };
      }
    }
    const { error } = await access.account.supabase.from('profiles').update({ avatar_path: null }).eq('id', id.data);
    if (error) return { success: false, message: 'The profile photo reference could not be cleared.' };
  } else {
    const update = action.data === 'verify_doctor' ? { verification_status: 'verified_doctor' }
      : action.data === 'verify_nurse' ? { verification_status: 'verified_nurse' }
      : action.data === 'remove_verification' ? { verification_status: 'unverified' }
      : action.data === 'suspend' ? { suspended: true }
      : action.data === 'reactivate' ? { suspended: false }
      : action.data === 'make_admin' ? { is_admin: true }
      : { is_admin: false };
    const { error } = await access.account.supabase.from('profiles').update(update).eq('id', id.data);
    if (error) return { success: false, message: 'The user account could not be updated.' };
  }

  // Profiles trigger writes the audit entry containing changed field names only.
  revalidateAdminPaths();
  return { success: true, message: 'User account updated.' };
}

const articleSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(3).max(180),
  slug: z.string().trim().toLowerCase().min(3).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  summary: z.string().trim().min(10).max(500),
  body: z.string().trim().min(20).max(30000),
  category: articleCategorySchema,
  readTimeMinutes: z.coerce.number().int().positive(),
  published: z.boolean(),
});

export async function saveKnowledgeArticle(formData: FormData): Promise<AdminActionResult> {
  const access = await requireAdminAccount();
  if (!access.allowed) return { success: false, message: 'Access denied' };
  const rawId = String(formData.get('id') ?? '').trim();
  const parsed = articleSchema.safeParse({
    id: rawId || undefined,
    title: String(formData.get('title') ?? ''),
    slug: String(formData.get('slug') ?? ''),
    summary: String(formData.get('summary') ?? ''),
    body: String(formData.get('body') ?? ''),
    category: String(formData.get('category') ?? ''),
    readTimeMinutes: formData.get('readTimeMinutes'),
    published: formData.get('published') === 'on',
  });
  if (!parsed.success) return { success: false, message: parsed.error.issues[0]?.message ?? 'Check the article fields.' };
  const payload = {
    title: parsed.data.title,
    slug: parsed.data.slug,
    summary: parsed.data.summary,
    body: parsed.data.body,
    category: parsed.data.category,
    read_time_minutes: parsed.data.readTimeMinutes,
    published: parsed.data.published,
  };
  const result = parsed.data.id
    ? await access.account.supabase.from('articles').update(payload).eq('id', parsed.data.id)
    : await access.account.supabase.from('articles').insert(payload);
  if (result.error) {
    if (result.error.code === '23505') return { success: false, message: 'That article URL already exists. Choose another slug.' };
    return { success: false, message: 'The article could not be saved.' };
  }
  revalidateAdminPaths();
  return { success: true, message: parsed.data.published ? 'Article saved and published.' : 'Article saved as a draft.' };
}

export async function deleteKnowledgeArticle(formData: FormData): Promise<AdminActionResult> {
  const access = await requireAdminAccount();
  if (!access.allowed) return { success: false, message: 'Access denied' };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { success: false, message: 'Invalid article.' };
  const { error } = await access.account.supabase.from('articles').delete().eq('id', id.data);
  if (error) return { success: false, message: 'The article could not be deleted.' };
  revalidateAdminPaths();
  return { success: true, message: 'Article deleted.' };
}

export async function correctDoctorReview(formData: FormData): Promise<AdminActionResult> {
  const access = await requireAdminAccount();
  if (!access.allowed) return { success: false, message: 'Access denied' };
  const scanId = z.string().trim().min(1).max(100).safeParse(formData.get('scan_id'));
  const predicted = z.enum(['Normal', 'Pneumonia', 'Tuberculosis', 'COVID-19']).safeParse(formData.get('predicted_class'));
  const confirmed = z.enum(['Normal', 'Pneumonia', 'Tuberculosis', 'COVID-19', 'Other / not supported']).safeParse(formData.get('confirmed_class'));
  const confidence = z.coerce.number().finite().min(0).max(1).safeParse(formData.get('model_confidence'));
  if (!scanId.success || !predicted.success || !confirmed.success || !confidence.success) return { success: false, message: 'Invalid review correction.' };
  const { error } = await access.account.supabase.from('scan_reviews').update({
    predicted_class: predicted.data,
    confirmed_class: confirmed.data,
    model_confidence: confidence.data,
  }).eq('scan_id', scanId.data);
  if (error) return { success: false, message: 'The review could not be corrected.' };
  revalidatePath('/admin/performance');
  revalidatePath('/portal/performance');
  return { success: true, message: 'Review corrected and audit entry recorded.' };
}

