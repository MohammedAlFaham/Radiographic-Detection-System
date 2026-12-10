/* eslint-disable @next/next/no-img-element -- Avatars are served by an authenticated same-origin endpoint. */
"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Check, ChevronDown, ChevronUp, MessageCircle, Pin, Plus, Search, ShieldCheck, ThumbsUp, Trash2, Flag, X } from 'lucide-react';
import { useLanguage } from '@/components/providers/LanguageProvider';
import {
  createDiscussionComment,
  createDiscussionPost,
  deleteDiscussionItem,
  reportDiscussionItem,
  toggleDiscussionAction,
} from '@/app/actions/discussions';
import { containsLikelyPatientData, PATIENT_DATA_WARNING } from '@/lib/discussions/privacy';
import { AuthorProfileCard } from '@/components/discussions/AuthorProfileCard';
import { DISCUSSION_CATEGORIES, type ContentReportReason, type DiscussionPost, type DiscussionTrending } from '@/lib/discussions/types';

type Props = {
  posts: DiscussionPost[];
  trending: DiscussionTrending;
  currentUserId: string;
  error?: string | null;
  trendError?: string | null;
  initialView?: 'all' | 'mine';
};

type ReportTarget = { itemType: 'post' | 'comment'; itemId: string } | null;
type ReplyTarget = { postId: string; parentCommentId: string | null } | null;

const REPORT_REASONS: ContentReportReason[] = [
  'Contains patient information', 'Inappropriate', 'Spam', 'Misinformation', 'Other',
];
const SORT_OPTIONS = ['Trending', 'Most Recent', 'Most Upvoted', 'Most Commented', 'Most Confirmed'] as const;
type SortOption = (typeof SORT_OPTIONS)[number];

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'U';
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function DiscussionsClient({ posts, trending, currentUserId, error, trendError, initialView = 'all' }: Props) {
  const { t } = useLanguage();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<(typeof DISCUSSION_CATEGORIES)[number]>('General Discussions');
  const [conditionSeen, setConditionSeen] = useState('');
  const [extraDisease, setExtraDisease] = useState('');
  const [combinationTag, setCombinationTag] = useState('');
  const [body, setBody] = useState('');
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [sort, setSort] = useState<SortOption>('Trending');
  const [expandedPosts, setExpandedPosts] = useState<Set<string>>(new Set());
  const [replyTarget, setReplyTarget] = useState<ReplyTarget>(null);
  const [replyBody, setReplyBody] = useState('');
  const [replyError, setReplyError] = useState('');
  const [reportTarget, setReportTarget] = useState<ReportTarget>(null);
  const [reportReason, setReportReason] = useState<ContentReportReason>('Contains patient information');
  const [reportNote, setReportNote] = useState('');
  const [reportError, setReportError] = useState('');
  const [notice, setNotice] = useState('');
  const [votePulse, setVotePulse] = useState<{ postId: string; action: 'confirm' | 'helpful' } | null>(null);
  const votePulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (votePulseTimer.current) clearTimeout(votePulseTimer.current); }, []);

  const filteredPosts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const visible = posts.filter((post) => {
      const matchesCategory = activeCategory === 'All' || post.category === activeCategory;
      const searchable = [post.title, post.body, post.category, post.extraDisease ?? '', post.combinationTag ?? '', post.author?.fullName ?? '', post.author?.username ?? '', post.author?.designation ?? ''].join(' ').toLocaleLowerCase();
      return matchesCategory && (!query || searchable.includes(query));
    });
    return [...visible].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sort === 'Most Recent') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sort === 'Most Upvoted') return b.helpfulCount - a.helpfulCount || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sort === 'Most Commented') return b.comments.length - a.comments.length || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sort === 'Most Confirmed') return b.confirmationCount - a.confirmationCount || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      const scoreA = a.confirmationCount + a.helpfulCount + a.comments.length;
      const scoreB = b.confirmationCount + b.helpfulCount + b.comments.length;
      return scoreB - scoreA || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [posts, search, activeCategory, sort]);

  function submitPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setFormSuccess('');
    if (containsLikelyPatientData([title, extraDisease, combinationTag, body].join('\n'))) {
      setFormError(PATIENT_DATA_WARNING);
      return;
    }
    startTransition(async () => {
      const result = await createDiscussionPost({
        title, category, conditionSeen: conditionSeen || null,
        extraDisease: extraDisease || null, combinationTag: combinationTag || null, body,
      });
      if (!result.success) {
        setFormError(result.error);
        return;
      }
      setTitle(''); setCategory('General Discussions'); setConditionSeen('');
      setExtraDisease(''); setCombinationTag(''); setBody('');
      setFormSuccess(t('discussion.postSubmitted'));
      router.refresh();
    });
  }

  function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!replyTarget) return;
    setReplyError('');
    if (containsLikelyPatientData(replyBody)) {
      setReplyError(PATIENT_DATA_WARNING);
      return;
    }
    startTransition(async () => {
      const result = await createDiscussionComment({
        postId: replyTarget.postId,
        parentCommentId: replyTarget.parentCommentId,
        body: replyBody,
      });
      if (!result.success) {
        setReplyError(result.error);
        return;
      }
      setReplyTarget(null); setReplyBody(''); setReplyError('');
      setNotice(t('discussion.commentSubmitted'));
      router.refresh();
    });
  }

  function toggleAction(postId: string, action: 'confirm' | 'helpful') {
    setNotice('');
    startTransition(async () => {
      const result = await toggleDiscussionAction(postId, action);
      if (!result.success) setNotice(result.error);
      else {
        setVotePulse({ postId, action });
        if (votePulseTimer.current) clearTimeout(votePulseTimer.current);
        votePulseTimer.current = setTimeout(() => setVotePulse(null), 480);
        router.refresh();
      }
    });
  }

  function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reportTarget) return;
    setReportError('');
    if (containsLikelyPatientData(reportNote)) {
      setReportError(PATIENT_DATA_WARNING);
      return;
    }
    startTransition(async () => {
      const result = await reportDiscussionItem({ ...reportTarget, reason: reportReason, note: reportNote || null });
      if (!result.success) {
        setReportError(result.error);
        return;
      }
      setReportTarget(null); setReportNote(''); setReportReason('Contains patient information');
      setNotice(t('discussion.reportSubmitted'));
      router.refresh();
    });
  }

  function removeItem(itemType: 'post' | 'comment', id: string) {
    const message = itemType === 'post' ? t('discussion.confirmDeletePost') : t('discussion.confirmDeleteComment');
    if (!window.confirm(message)) return;
    startTransition(async () => {
      const result = await deleteDiscussionItem(itemType, id);
      if (!result.success) setNotice(result.error);
      else {
        setNotice(t('discussion.contentDeleted'));
        router.refresh();
      }
    });
  }

  function toggleComments(postId: string) {
    setExpandedPosts((current) => {
      const next = new Set(current);
      if (next.has(postId)) next.delete(postId); else next.add(postId);
      return next;
    });
  }

  function renderReportForm(itemType: 'post' | 'comment', itemId: string) {
    if (reportTarget?.itemType !== itemType || reportTarget.itemId !== itemId) return null;
    return (
      <form onSubmit={submitReport} className="mt-3 space-y-3 rounded-xl border border-border bg-surface-subtle p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold">{t('discussion.reportContent')}</p>
          <button type="button" onClick={() => setReportTarget(null)} aria-label={t('common.close')} className="rounded-lg p-1 text-muted-foreground hover:bg-muted"><X size={16} /></button>
        </div>
        <label className="block text-xs font-medium text-muted-foreground">{t('discussion.reportReason')}
          <select value={reportReason} onChange={(event) => setReportReason(event.target.value as ContentReportReason)} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground">
            {REPORT_REASONS.map((reason) => <option key={reason} value={reason}>{t(`discussion.reason.${reason}`)}</option>)}
          </select>
        </label>
        <label className="block text-xs font-medium text-muted-foreground">{t('discussion.optionalNote')}
          <textarea value={reportNote} onChange={(event) => setReportNote(event.target.value)} maxLength={2000} rows={2} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground" />
        </label>
        <p className="text-xs text-muted-foreground">{t('discussion.privacyShort')}</p>
        {reportError ? <p role="alert" className="text-xs text-destructive">{reportError}</p> : null}
        <button disabled={pending} className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{t('discussion.submitReport')}</button>
      </form>
    );
  }

  function renderComment(comment: DiscussionPost['comments'][number], postId: string, isReply = false) {
    const displayName = comment.author?.fullName ?? t('discussion.deletedUser');
    return (
      <div key={comment.id} className={`${isReply ? 'ms-8 border-s border-border ps-3' : ''} py-3`}>
        <div className="flex items-start gap-2">
          <Avatar name={displayName} url={comment.author?.avatarUrl ?? null} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {comment.author ? <AuthorProfileCard author={comment.author} /> : <span className="text-xs font-semibold">{displayName}</span>}
              {comment.author && comment.author.verificationStatus !== 'unverified' ? <VerifiedMark /> : null}
              {comment.author ? <span className="text-[11px] text-muted-foreground">{comment.author.designation}</span> : null}
              <time className="text-[11px] text-muted-foreground">{formatDate(comment.createdAt)}</time>
            </div>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{comment.body}</p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs">
              {!isReply ? <button type="button" onClick={() => { setReplyTarget({ postId, parentCommentId: comment.id }); setReplyBody(''); setReplyError(''); }} className="font-medium text-primary hover:underline">{t('discussion.reply')}</button> : null}
              <button type="button" onClick={() => { setReportTarget({ itemType: 'comment', itemId: comment.id }); setReportError(''); }} className="text-muted-foreground hover:text-foreground">{t('discussion.report')}</button>
              {comment.authorId === currentUserId ? <button type="button" onClick={() => removeItem('comment', comment.id)} className="text-destructive hover:underline">{t('discussion.delete')}</button> : null}
            </div>
            {renderReportForm('comment', comment.id)}
            {replyTarget?.postId === postId && replyTarget.parentCommentId === comment.id ? (
              <form onSubmit={submitComment} className="mt-3 space-y-2">
                <textarea value={replyBody} onChange={(event) => setReplyBody(event.target.value)} rows={2} maxLength={5000} placeholder={t('discussion.replyPlaceholder')} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
                {replyError ? <p role="alert" className="text-xs text-destructive">{replyError}</p> : null}
                <div className="flex gap-2">
                  <button disabled={pending || !replyBody.trim()} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50">{t('discussion.sendReply')}</button>
                  <button type="button" onClick={() => { setReplyTarget(null); setReplyBody(''); }} className="rounded-lg border border-border px-3 py-1.5 text-xs">{t('common.cancel')}</button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
      <div className="mb-6 max-w-4xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{t('discussion.eyebrow')}</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{initialView === 'mine' ? t('discussion.myPostsTitle') : t('discussion.title')}</h1>
        {initialView === 'all' ? <p className="mt-3 text-sm leading-6 text-muted-foreground">{t('discussion.subtitle')}</p> : <p className="mt-3 text-sm leading-6 text-muted-foreground">{t('discussion.myPostsDescription')}</p>}
      </div>

      {initialView === 'all' ? (
        <>
          <div className="mb-4 flex gap-3 rounded-2xl border border-warning-foreground/20 bg-warning-surface p-4 text-warning-foreground">
            <AlertTriangle size={20} className="mt-0.5 shrink-0" />
            <p className="text-sm leading-6">{t('discussion.warning')}</p>
          </div>
          <div className="mb-6 rounded-2xl border border-border bg-card p-4">
            <div className="flex items-start gap-3">
              <ShieldCheck size={19} className="mt-0.5 shrink-0 text-primary" />
              <p className="text-sm leading-6 text-muted-foreground">{t('discussion.privacyReminder')}</p>
            </div>
          </div>
        </>
      ) : null}

      {notice ? <div role="status" className="mb-4 rounded-xl border border-border bg-surface-subtle px-4 py-3 text-sm">{notice}</div> : null}
      {error ? <div role="alert" className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div> : null}

      {initialView === 'all' ? (
        <div className="mb-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <section className="rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-5">
            <h2 className="text-lg font-semibold">{t('discussion.shareTitle')}</h2>
            <form onSubmit={submitPost} className="mt-4 grid gap-4">
              <label className="grid gap-1.5 text-sm font-medium">{t('discussion.field.title')}
                <input value={title} onChange={(event) => setTitle(event.target.value)} minLength={5} maxLength={180} required className="rounded-xl border border-input bg-background px-3 py-2.5 font-normal" />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-medium">{t('discussion.field.category')}
                  <select value={category} onChange={(event) => setCategory(event.target.value as (typeof DISCUSSION_CATEGORIES)[number])} className="rounded-xl border border-input bg-background px-3 py-2.5 font-normal">
                    {DISCUSSION_CATEGORIES.map((item) => <option key={item} value={item}>{t(`discussion.category.${item}`)}</option>)}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium">{t('discussion.field.condition')}
                  <select value={conditionSeen} onChange={(event) => setConditionSeen(event.target.value)} className="rounded-xl border border-input bg-background px-3 py-2.5 font-normal">
                    <option value="">{t('discussion.optional')}</option>
                    {['COVID-19', 'Pneumonia', 'TB', 'Other'].map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-medium">{t('discussion.field.extraDisease')}
                  <input value={extraDisease} onChange={(event) => setExtraDisease(event.target.value)} maxLength={160} placeholder={t('discussion.field.extraDiseasePlaceholder')} className="rounded-xl border border-input bg-background px-3 py-2.5 font-normal" />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">{t('discussion.field.combinationTag')}
                  <input value={combinationTag} onChange={(event) => setCombinationTag(event.target.value)} maxLength={160} placeholder={t('discussion.field.combinationPlaceholder')} className="rounded-xl border border-input bg-background px-3 py-2.5 font-normal" />
                </label>
              </div>
              <label className="grid gap-1.5 text-sm font-medium">{t('discussion.field.description')}
                <textarea value={body} onChange={(event) => setBody(event.target.value)} required minLength={10} maxLength={12000} rows={5} placeholder={t('discussion.field.descriptionPlaceholder')} className="rounded-xl border border-input bg-background px-3 py-2.5 font-normal" />
              </label>
              <p className="text-xs leading-5 text-muted-foreground">{t('discussion.noImages')}</p>
              {formError ? <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p> : null}
              {formSuccess ? <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-sm text-secondary-foreground">{formSuccess}</p> : null}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">{t('discussion.privacyShort')}</span>
                <button disabled={pending} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition-transform hover:scale-[1.02] disabled:opacity-50">
                  <Plus size={16} /> {t('discussion.shareButton')}
                </button>
              </div>
            </form>
          </section>
          <TrendingPanel trending={trending} trendError={trendError} t={t} />
        </div>
      ) : null}

      <section aria-label={t('discussion.listLabel')}>
        <div className="mb-4 flex flex-col gap-3">
          <div className="relative">
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('discussion.searchPlaceholder')} className="w-full rounded-xl border border-input bg-card py-2.5 ps-10 pe-3 text-sm" />
          </div>
          {initialView === 'all' ? (
            <div className="flex flex-wrap gap-2">
              {['All', ...DISCUSSION_CATEGORIES].map((item) => (
                <button key={item} type="button" onClick={() => setActiveCategory(item)} aria-pressed={activeCategory === item} data-active={activeCategory === item} className="nf-filter-chip rounded-full border px-3 py-1.5 text-xs font-medium">
                  {item === 'All' ? t('discussion.allCategories') : t(`discussion.category.${item}`)}
                </button>
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{initialView === 'mine' ? t('discussion.myPostsTitle') : t('discussion.latestDiscussions')}</h2>
            {initialView === 'all' ? (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">{t('discussion.sortBy')}
                <select value={sort} onChange={(event) => setSort(event.target.value as SortOption)} className="rounded-lg border border-input bg-card px-2.5 py-2 text-xs text-foreground">
                  {SORT_OPTIONS.map((item) => <option key={item} value={item}>{t(`discussion.sort.${item}`)}</option>)}
                </select>
              </label>
            ) : null}
          </div>
        </div>

        {posts.length === 0 && initialView === 'all' ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-14 text-center">
            <MessageCircle size={28} className="mx-auto text-muted-foreground" />
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-muted-foreground">{t('discussion.emptyExact')}</p>
          </div>
        ) : posts.length === 0 && initialView === 'mine' ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-14 text-center">
            <MessageCircle size={28} className="mx-auto text-muted-foreground" />
            <p className="mt-4 text-sm text-muted-foreground">{t('discussion.myPostsEmpty')}</p>
            <Link href="/portal/discussions" className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{t('discussion.shareClinicalExperience')}</Link>
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center text-sm text-muted-foreground">{t('discussion.noMatches')}</div>
        ) : (
          <div className="space-y-4">
            {filteredPosts.map((post) => {
              const displayName = post.author?.fullName ?? t('discussion.deletedUser');
              const topComments = post.comments.filter((comment) => comment.parentCommentId === null);
              const isExpanded = expandedPosts.has(post.id) || initialView === 'mine';
              return (
                <article id={post.id} key={post.id} className="scroll-mt-24 rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-5">
                  <div className="flex items-start gap-3">
                    <Avatar name={displayName} url={post.author?.avatarUrl ?? null} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        {post.author ? <AuthorProfileCard author={post.author} /> : <span className="text-sm font-semibold">{displayName}</span>}
                        {post.author && post.author.verificationStatus !== 'unverified' ? <VerifiedMark /> : null}
                        {post.author ? <span className="text-xs text-muted-foreground">{post.author.designation}</span> : null}
                        <time className="text-xs text-muted-foreground">{formatDate(post.createdAt)}</time>
                      </div>
                      {post.author ? <p className="mt-0.5 text-[11px] text-muted-foreground">{post.author.role} · @{post.author.username}</p> : null}
                    </div>
                    {post.authorId === currentUserId ? <button type="button" onClick={() => removeItem('post', post.id)} aria-label={t('discussion.deletePost')} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 size={16} /></button> : null}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">{t(`discussion.category.${post.category}`)}</span>
                    {post.conditionSeen ? <span className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground">{post.conditionSeen}</span> : null}
                    {post.combinationTag ? <span className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground">{post.combinationTag}</span> : null}
                    {post.pinned ? <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground"><Pin size={12} /> {t('discussion.pinned')}</span> : null}
                    {post.confirmationCount >= 5 ? <span className="rounded-full bg-destructive px-2.5 py-1 text-xs font-semibold text-destructive-foreground">{t('discussion.highRiskBlindSpot')}</span> : null}
                    {post.hidden ? <span className="rounded-full border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-xs text-destructive">{t('discussion.hiddenByModerator')}</span> : null}
                  </div>
                  <h3 className="mt-3 text-lg font-semibold leading-7">{post.title}</h3>
                  {post.extraDisease ? <p className="mt-1 text-xs text-muted-foreground">{t('discussion.extraDiseaseLabel')}: {post.extraDisease}</p> : null}
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">{post.body}</p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={pending || post.hidden} onClick={() => toggleAction(post.id, 'confirm')} aria-pressed={post.confirmedByMe} className={`nf-vote-control inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50 ${votePulse?.postId === post.id && votePulse.action === 'confirm' ? 'nf-vote-pulse' : ''} ${post.confirmedByMe ? 'border-primary bg-secondary text-secondary-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}><Check size={14} className="nf-vote-icon" /> {t('discussion.confirmObservation')} (+1) <span className="nf-vote-count">{post.confirmationCount}</span></button>
                      <button type="button" disabled={pending || post.hidden} onClick={() => toggleAction(post.id, 'helpful')} aria-pressed={post.helpfulByMe} className={`nf-vote-control inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50 ${votePulse?.postId === post.id && votePulse.action === 'helpful' ? 'nf-vote-pulse' : ''} ${post.helpfulByMe ? 'border-primary bg-secondary text-secondary-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}><ThumbsUp size={14} className="nf-vote-icon" /> {t('discussion.helpful')} <span className="nf-vote-count">{post.helpfulCount}</span></button>
                      <button type="button" onClick={() => toggleComments(post.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"><MessageCircle size={14} /> {t('discussion.replies')} ({post.comments.length}) {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</button>
                    </div>
                    <button type="button" onClick={() => { setReportTarget({ itemType: 'post', itemId: post.id }); setReportError(''); }} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"><Flag size={14} /> {t('discussion.report')}</button>
                  </div>
                  {renderReportForm('post', post.id)}

                  {isExpanded ? (
                    <div className="mt-4 border-t border-border pt-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold">{t('discussion.replies')}</h4>
                        <span className="text-xs text-muted-foreground">{post.comments.length}</span>
                      </div>
                      {topComments.length ? topComments.map((comment) => (
                        <div key={comment.id} className="border-b border-border/70 last:border-0">
                          {renderComment(comment, post.id)}
                          {post.comments.filter((reply) => reply.parentCommentId === comment.id).map((reply) => renderComment(reply, post.id, true))}
                        </div>
                      )) : <p className="py-4 text-sm text-muted-foreground">{t('discussion.noRepliesYet')}</p>}
                      <form onSubmit={submitComment} className="mt-3 space-y-2">
                        <textarea value={replyTarget?.postId === post.id && replyTarget.parentCommentId === null ? replyBody : ''} onChange={(event) => { setReplyTarget({ postId: post.id, parentCommentId: null }); setReplyBody(event.target.value); setReplyError(''); }} rows={2} maxLength={5000} placeholder={t('discussion.commentPlaceholder')} className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm" />
                        {replyTarget?.postId === post.id && replyTarget.parentCommentId === null && replyError ? <p role="alert" className="text-xs text-destructive">{replyError}</p> : null}
                        <div className="flex justify-end">
                          <button disabled={pending || !(replyTarget?.postId === post.id && replyTarget.parentCommentId === null && replyBody.trim())} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">{t('discussion.addComment')}</button>
                        </div>
                      </form>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  return <span className="nf-image-frame flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">{url ? <img src={url} alt="" className="h-full w-full object-cover" /> : initials(name)}</span>;
}

function VerifiedMark() {
  const { t } = useLanguage();
  return <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-secondary-foreground"><ShieldCheck size={11} /> {t('discussion.verified')}</span>;
}

function TrendingPanel({ trending, trendError, t }: { trending: DiscussionTrending; trendError?: string | null; t: (key: string) => string }) {
  const groups = [
    { title: t('discussion.trending.mostDiscussed'), items: trending.mostDiscussed },
    { title: t('discussion.trending.mostUpvoted'), items: trending.mostUpvoted },
    { title: t('discussion.trending.mostConfirmed'), items: trending.mostConfirmed },
  ];
  return (
    <aside className="h-fit rounded-2xl border border-border bg-card p-4 shadow-soft xl:sticky xl:top-24">
      <h2 className="text-base font-semibold">{t('discussion.trending.title')}</h2>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{t('discussion.trending.description')}</p>
      {trendError ? <p className="mt-3 rounded-lg bg-warning-surface p-2 text-xs text-warning-foreground">{trendError}</p> : null}
      <div className="mt-4 space-y-4">
        {groups.map((group) => (
          <div key={group.title}>
            <h3 className="text-xs font-semibold text-muted-foreground">{group.title}</h3>
            {group.items.length ? <ol className="mt-2 space-y-2">{group.items.map((item) => <li key={item.postId}><Link href={`/portal/discussions#${item.postId}`} className="flex items-start justify-between gap-2 text-xs hover:text-primary"><span className="line-clamp-2">{item.title}</span><span className="shrink-0 rounded-md bg-secondary px-1.5 py-0.5 text-secondary-foreground">{item.count}</span></Link></li>)}</ol> : <p className="mt-2 text-xs text-muted-foreground">{t('discussion.trending.noData')}</p>}
          </div>
        ))}
        <div>
          <h3 className="text-xs font-semibold text-muted-foreground">{t('discussion.trending.reportedTags')}</h3>
          {trending.frequentlyReportedCombinations.length ? <ul className="mt-2 space-y-2">{trending.frequentlyReportedCombinations.map((item) => <li key={item.tag} className="flex items-start justify-between gap-2 text-xs"><span>{item.tag}</span><span className="shrink-0 rounded-md bg-secondary px-1.5 py-0.5 text-secondary-foreground">{item.reportCount}</span></li>)}</ul> : <p className="mt-2 text-xs text-muted-foreground">{t('discussion.trending.noData')}</p>}
        </div>
      </div>
    </aside>
  );
}
