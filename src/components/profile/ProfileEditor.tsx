/* eslint-disable @next/next/no-img-element -- Private avatar routes require the visitor's session cookie and must not be fetched by the image optimizer. */
"use client";

import { useActionState, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  deleteAccountAction,
  logoutAction,
  removeAvatarAction,
  requestEmailChangeAction,
  updateProfileAction,
  uploadAvatarAction,
  type ActionState,
} from '@/app/actions/account';
import type { AccountProfile } from '@/lib/supabase/account';
import { Field, FormMessage, inputClass, SubmitButton } from '@/components/auth/AuthPrimitives';

const initialState: ActionState = { ok: false, message: '' };

function ActionFeedback({ state }: { state: ActionState }) {
  return state.message ? <FormMessage error={!state.ok}>{state.message}</FormMessage> : null;
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'U';
}

export function ProfileEditor({
  profile,
  email,
  phone,
  avatarUrl,
  completionMode = false,
}: {
  profile: AccountProfile;
  email: string;
  phone: string;
  avatarUrl: string | null;
  completionMode?: boolean;
}) {
  const [profileState, profileAction, profilePending] = useActionState(updateProfileAction, initialState);
  const [emailState, emailAction, emailPending] = useActionState(requestEmailChangeAction, initialState);
  const [uploadState, uploadAction, uploadPending] = useActionState(uploadAvatarAction, initialState);
  const [removeState, removeAction, removePending] = useActionState(removeAvatarAction, initialState);
  const [deleteState, deleteAction, deletePending] = useActionState(deleteAccountAction, initialState);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  useEffect(() => {
    if (uploadState.ok) setPreviewUrl(null);
    if (uploadState.ok || removeState.ok || profileState.ok) router.refresh();
  }, [uploadState.ok, removeState.ok, profileState.ok, router]);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary">Account settings</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{completionMode ? 'Complete your profile' : 'My profile'}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Keep your professional details current. Never upload patient images, X-rays or identity documents.</p>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
        <h2 className="text-lg font-semibold">Profile photo</h2>
        <p className="mt-1 text-sm text-muted-foreground">Upload your own JPG, PNG or WebP photo, up to 2 MB. It is stored privately and shown only to logged-in portal users.</p>
        <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex size-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-secondary text-2xl font-semibold text-secondary-foreground">
            {previewUrl ? <img src={previewUrl} alt="Selected profile photo preview" className="h-full w-full object-cover" /> : avatarUrl ? <img src={avatarUrl} alt={`${profile.full_name} profile photo`} className="h-full w-full object-cover" /> : initials(profile.full_name)}
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <form action={uploadAction} className="space-y-3">
              <Field label="Choose a profile photo" hint="The server checks the real image format, limits it to 2 MB, crops it square and re-encodes it to remove metadata.">
                <input name="avatar" type="file" accept="image/jpeg,image/png,image/webp" required onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (previewUrl) URL.revokeObjectURL(previewUrl);
                  setPreviewUrl(file ? URL.createObjectURL(file) : null);
                }} className="block w-full text-sm text-muted-foreground file:mr-4 file:rounded-lg file:border-0 file:bg-secondary file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-secondary-foreground" />
              </Field>
              <button type="submit" disabled={uploadPending} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{uploadPending ? 'Uploading…' : 'Upload photo'}</button>
            </form>
            <ActionFeedback state={uploadState} />
            {avatarUrl || previewUrl ? <form action={removeAction}><button type="submit" disabled={removePending} className="text-sm font-medium text-destructive underline-offset-4 hover:underline disabled:opacity-60">{removePending ? 'Removing…' : 'Remove photo'}</button><ActionFeedback state={removeState} /></form> : null}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
        <h2 className="text-lg font-semibold">Professional information</h2>
        <p className="mt-1 text-sm text-muted-foreground">Your username and professional role are fixed after registration. Verification can only be changed by an administrator.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Username"><input className={inputClass} value={profile.username} readOnly /></Field>
          <Field label="Professional role"><input className={inputClass} value={profile.role} readOnly /></Field>
          <Field label="Verification status"><input className={inputClass} value={profile.verification_status === 'verified_doctor' ? 'Verified Doctor' : profile.verification_status === 'verified_nurse' ? 'Verified Nurse' : 'Unverified'} readOnly /></Field>
        </div>
        <form action={profileAction} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name"><input className={inputClass} name="fullName" maxLength={120} defaultValue={profile.full_name} required /></Field>
            <Field label="Designation"><input className={inputClass} name="designation" maxLength={120} defaultValue={profile.designation} required /></Field>
            <Field label="Hospital or clinic"><input className={inputClass} name="hospital" maxLength={160} defaultValue={profile.hospital} required /></Field>
            <Field label="City"><input className={inputClass} name="city" maxLength={100} defaultValue={profile.city} required /></Field>
            <Field label="State"><input className={inputClass} name="state" maxLength={100} defaultValue={profile.state} required /></Field>
            <Field label="Phone number (optional)" hint="Indian mobile number, with optional +91."><input className={inputClass} name="phone" type="tel" defaultValue={phone} placeholder="Enter Indian mobile number" /></Field>
          </div>
          <label className="flex items-start gap-3 rounded-xl border border-border p-3.5 text-sm leading-6">
            <input type="checkbox" name="phoneVisible" defaultChecked={profile.phone_visible} className="mt-1 size-4 accent-primary" />
            <span>Show my phone number to other verified healthcare professionals. Off by default. Your phone remains private from visitors and unverified users.</span>
          </label>
          <ActionFeedback state={profileState} />
          <button type="submit" disabled={profilePending} className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">{profilePending ? 'Saving…' : 'Save profile'}</button>
        </form>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
        <h2 className="text-lg font-semibold">Email address</h2>
        <p className="mt-1 text-sm text-muted-foreground">Current email: <strong className="break-all text-foreground">{email}</strong>. Changing it requires email verification.</p>
        <form action={emailAction} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1"><Field label="New email address"><input className={inputClass} type="email" name="email" autoComplete="email" required /></Field></div>
          <button type="submit" disabled={emailPending} className="min-h-11 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-60">{emailPending ? 'Sending…' : 'Change email'}</button>
        </form>
        <div className="mt-3"><ActionFeedback state={emailState} /></div>
      </section>

      {completionMode ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-subtle p-4">
          <p className="text-sm text-muted-foreground">You can finish this later from My Profile.</p>
          <Link href="/portal" className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Skip for now</Link>
        </div>
      ) : (
        <section className="rounded-2xl border border-destructive/30 bg-card p-5 shadow-soft sm:p-6">
          <h2 className="text-lg font-semibold text-destructive">Delete my account</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">This permanently removes your account, private contact details and profile photo. Your discussion posts and comments remain visible as “Deleted user”. This action cannot be undone.</p>
          <form action={deleteAction} className="mt-4 max-w-md space-y-3">
            <Field label="Type DELETE to confirm"><input className={inputClass} name="confirmation" autoComplete="off" required /></Field>
            <ActionFeedback state={deleteState} />
            <button type="submit" disabled={deletePending} className="rounded-xl bg-destructive px-4 py-2.5 text-sm font-semibold text-destructive-foreground disabled:opacity-60">{deletePending ? 'Deleting…' : 'Delete my account'}</button>
          </form>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <Link href="/portal" className="font-medium text-primary hover:underline">Back to portal</Link>
        <form action={logoutAction}><button type="submit" className="font-medium hover:text-primary">Log out</button></form>
      </div>
    </main>
  );
}
