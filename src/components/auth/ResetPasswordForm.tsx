"use client";

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthPanel, Field, FormMessage, inputClass, SubmitButton } from '@/components/auth/AuthPrimitives';

export function ResetPasswordForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage(''); setError(false);
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    const confirm = String(form.get('confirmPassword') ?? '');
    if (password !== confirm) { setMessage('Passwords do not match.'); setError(true); setPending(false); return; }
    try {
      const response = await fetch('/api/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
      const data = await response.json() as { ok?: boolean; message?: string };
      if (!response.ok || !data.ok) { setMessage(data.message ?? 'Password could not be changed. Open the latest reset link again.'); setError(true); }
      else { setMessage('Password updated. You can now sign in.'); window.setTimeout(() => router.replace('/login'), 900); }
    } catch { setMessage('Network error. Try again.'); setError(true); }
    finally { setPending(false); }
  }
  return <AuthPanel title="Choose a new password" description="Use at least 8 characters. This link must have been opened from your password reset email.">
    <form onSubmit={submit} className="space-y-5">
      <Field label="New password"><input className={inputClass} type="password" name="password" minLength={8} autoComplete="new-password" required /></Field>
      <Field label="Confirm new password"><input className={inputClass} type="password" name="confirmPassword" minLength={8} autoComplete="new-password" required /></Field>
      {message ? <FormMessage error={error}>{message}</FormMessage> : null}
      <SubmitButton pending={pending}>Update password</SubmitButton>
      <p className="text-center text-sm"><Link href="/login" className="font-medium text-primary hover:underline">Back to login</Link></p>
    </form>
  </AuthPanel>;
}
