"use client";

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { AuthPanel, Field, FormMessage, inputClass, SubmitButton } from '@/components/auth/AuthPrimitives';
import { CaptchaWidget } from '@/components/auth/CaptchaWidget';

export function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const handleCaptcha = useCallback((token: string) => setCaptchaToken(token), []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage('');
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.get('email'), captchaToken }) });
      const data = await response.json() as { message?: string };
      setMessage(data.message ?? (response.ok ? 'Check your email.' : 'Could not send the reset link.'));
    } catch { setMessage('Network error. Try again.'); }
    finally { setPending(false); }
  }
  return <AuthPanel title="Reset your password" description="Enter the email address associated with your account. We will send a password reset link if an account exists.">
    <form onSubmit={submit} className="space-y-5">
      <Field label="Email address"><input className={inputClass} type="email" name="email" autoComplete="email" required /></Field>
      <CaptchaWidget onToken={handleCaptcha} />
      {message ? <FormMessage>{message}</FormMessage> : null}
      <SubmitButton pending={pending}>Send reset link</SubmitButton>
      <p className="text-center text-sm"><Link href="/login" className="font-medium text-primary hover:underline">Back to login</Link></p>
    </form>
  </AuthPanel>;
}
