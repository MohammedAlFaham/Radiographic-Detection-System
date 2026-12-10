'use client';

import { useId, useState, useTransition } from 'react';
import { getPortalProfileCard, type PortalProfileCardData } from '@/app/actions/profile-card';
import type { DiscussionAuthor } from '@/lib/discussions/types';
import { useLanguage } from '@/components/providers/LanguageProvider';

export function AuthorProfileCard({ author }: { author: DiscussionAuthor }) {
  const { t } = useLanguage();
  const panelId = `portal-profile-card-${useId()}`;
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState<PortalProfileCardData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !loaded) {
      startTransition(async () => {
        const result = await getPortalProfileCard(author.id);
        setDetails(result);
        setLoaded(true);
      });
    }
  }

  return (
    <span className="relative inline-flex max-w-full align-middle">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={`${t('profileCard.viewProfile')}: ${author.fullName}`}
        aria-controls={panelId}
        className="min-h-9 max-w-full rounded-md text-left text-sm font-semibold text-foreground underline-offset-4 transition-colors duration-180 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {author.fullName}
      </button>
      {open ? (
        <span
          id={panelId}
          role="region"
          aria-label={t('profileCard.regionLabel')}
          className="absolute start-0 top-full z-30 mt-2 block w-[min(20rem,calc(100vw-3rem))] rounded-2xl border border-border bg-card p-4 text-start shadow-xl"
        >
          <span className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block break-words text-sm font-semibold text-foreground">{details?.fullName ?? author.fullName}</span>
              <span className="mt-1 block text-xs text-muted-foreground">@{details?.username ?? author.username}</span>
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('common.close')}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span aria-hidden="true">×</span>
            </button>
          </span>
          {pending ? <span role="status" className="mt-3 block text-xs text-muted-foreground">{t('common.loading')}</span> : null}
          {!pending && details ? (
            <span className="mt-3 block space-y-2 text-xs">
              <span className="block text-foreground">{details.role} · {details.designation}</span>
              {details.verificationStatus !== 'unverified' ? (
                <span className="inline-flex rounded-full bg-secondary px-2.5 py-1 font-semibold text-secondary-foreground">{details.verificationStatus === 'verified_doctor' ? t('profileCard.verifiedDoctor') : t('profileCard.verifiedNurse')}</span>
              ) : null}
              {details.phone ? (
                <span className="block border-t border-border pt-2">
                  <span className="block text-muted-foreground">{t('profileCard.phone')}</span>
                  <a className="mt-1 inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href={`tel:${details.phone}`}>{details.phone}</a>
                </span>
              ) : null}
            </span>
          ) : null}
          {!pending && loaded && !details ? <span role="status" className="mt-3 block text-xs text-muted-foreground">{t('profileCard.unavailable')}</span> : null}
          {!pending && details && !details.phone ? <span className="mt-2 block text-xs text-muted-foreground">{t('profileCard.phonePrivate')}</span> : null}
        </span>
      ) : null}
    </span>
  );
}
