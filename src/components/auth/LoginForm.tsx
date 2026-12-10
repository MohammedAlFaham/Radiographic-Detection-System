"use client";

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthPanel, Field, FormMessage, inputClass, SubmitButton } from '@/components/auth/AuthPrimitives';
import { CaptchaWidget } from '@/components/auth/CaptchaWidget';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState(searchParams.get('error') === 'suspended' ? 'This account is suspended. Contact the project administrator.' : '');
  const [captchaToken, setCaptchaToken] = useState('');
  const handleCaptcha = useCallback((token: string) => setCaptchaToken(token), []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage('');
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: form.get('identifier'), password: form.get('password'), captchaToken, next: searchParams.get('next') ?? '' }) });
      const data = await response.json() as { ok?: boolean; message?: string; redirectTo?: string };
      if (!response.ok || !data.ok) setMessage(data.message ?? 'Sign-in failed.');
      else router.replace(data.redirectTo ?? '/portal');
    } catch { setMessage('Network error. Check your connection and try again.'); }
    finally { setPending(false); }
  }

  return <AuthPanel title="Welcome back" description="Log in with your email address or your public username.">
    <form onSubmit={submit} className="space-y-5">
      <Field label="Email or username"><input className={inputClass} name="identifier" autoComplete="username" required /></Field>
      <Field label="Password"><input className={inputClass} name="password" type="password" autoComplete="current-password" required /></Field>
      <div className="text-right"><Link href="/forgot-password" className="text-sm font-medium text-primary hover:underline">Forgot password?</Link></div>
      <CaptchaWidget onToken={handleCaptcha} />
      <FormMessage error={Boolean(message)}>{message}</FormMessage>
      <SubmitButton pending={pending}>Log in</SubmitButton>
      <p className="text-center text-sm text-muted-foreground">New here? <Link href="/register" className="font-semibold text-primary hover:underline">Create an account</Link></p>
    </form>
  </AuthPanel>;
}
