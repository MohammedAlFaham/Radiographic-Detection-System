"use client";

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthPanel, Field, FormMessage, inputClass, SubmitButton } from '@/components/auth/AuthPrimitives';
import { CaptchaWidget } from '@/components/auth/CaptchaWidget';

type ApiState = { message: string; error: boolean };

function passwordStrength(password: string) {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return { score, label: ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'][score] };
}

export function RegisterForm() {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ApiState>({ message: '', error: false });
  const [emailForResend, setEmailForResend] = useState('');
  const [username, setUsername] = useState('');
  const [usernameState, setUsernameState] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'offline'>('idle');
  const [password, setPassword] = useState('');
  const [phoneVisible, setPhoneVisible] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');

  const strength = useMemo(() => passwordStrength(password), [password]);
  const handleCaptcha = useCallback((token: string) => setCaptchaToken(token), []);

  useEffect(() => {
    const normalized = username.trim().toLowerCase();
    if (!normalized) { setUsernameState('idle'); return; }
    if (!/^[a-z0-9_]{4,20}$/.test(normalized)) { setUsernameState('invalid'); return; }
    setUsernameState('checking');
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/auth/username-availability?username=${encodeURIComponent(normalized)}`, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) { setUsernameState('offline'); return; }
        const data = await response.json() as { available?: boolean };
        setUsernameState(data.available ? 'available' : 'taken');
      } catch {
        if (!controller.signal.aborted) setUsernameState('offline');
      }
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [username]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult({ message: '', error: false });
    if (usernameState === 'taken' || usernameState === 'invalid' || usernameState === 'offline') {
      setResult({ message: usernameState === 'offline' ? 'Username availability is temporarily unavailable. Try again.' : 'Choose an available username.', error: true });
      return;
    }
    const form = new FormData(event.currentTarget);
    if (form.get('password') !== form.get('confirmPassword')) {
      setResult({ message: 'Passwords do not match.', error: true });
      return;
    }
    setPending(true);
    const payload = {
      fullName: String(form.get('fullName') ?? ''),
      username: username.trim().toLowerCase(),
      email: String(form.get('email') ?? ''),
      password: String(form.get('password') ?? ''),
      confirmPassword: String(form.get('confirmPassword') ?? ''),
      role: String(form.get('role') ?? ''),
      designation: String(form.get('designation') ?? ''),
      hospital: String(form.get('hospital') ?? ''),
      city: String(form.get('city') ?? ''),
      state: String(form.get('state') ?? ''),
      phone: String(form.get('phone') ?? ''),
      phoneVisible,
      registrationNumber: String(form.get('registrationNumber') ?? ''),
      termsAccepted: form.get('termsAccepted') === 'on',
      captchaToken,
    };
    try {
      const response = await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await response.json() as { ok?: boolean; message?: string };
      if (!response.ok || !data.ok) {
        setResult({ message: data.message ?? 'Registration could not be completed.', error: true });
      } else {
        setEmailForResend(payload.email);
        setResult({ message: '', error: false });
      }
    } catch {
      setResult({ message: 'Network error. Check your connection and try again.', error: true });
    } finally {
      setPending(false);
    }
  }

  if (emailForResend) {
    return <AuthPanel title="Check your email" description="Your account details were submitted. Confirm your email address before signing in.">
      <div className="space-y-4">
        <div className="rounded-2xl border border-border bg-surface-subtle p-4">
          <p className="text-sm text-muted-foreground">Confirmation email sent to</p>
          <p className="mt-1 break-all font-semibold text-foreground">{emailForResend}</p>
        </div>
        <CaptchaWidget onToken={handleCaptcha} />
        <ResendConfirmation email={emailForResend} captchaToken={captchaToken} />
        <button type="button" onClick={() => setEmailForResend('')} className="w-full text-sm font-medium text-primary hover:underline">Back to registration</button>
      </div>
    </AuthPanel>;
  }

  const usernameMessage = {
    idle: '', checking: 'Checking availability…', available: 'Username available', taken: 'Username already taken', invalid: 'Use 4–20 letters, numbers or underscores', offline: 'Could not check availability',
  }[usernameState];

  return <AuthPanel title="Create your account" description="For healthcare professionals. Your email must be verified before you can sign in.">
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name"><input className={inputClass} name="fullName" autoComplete="name" maxLength={120} required /></Field>
        <Field label="Username">
          <input className={inputClass} name="username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" minLength={4} maxLength={20} required aria-describedby="username-status" />
          <span id="username-status" className={`text-xs ${usernameState === 'available' ? 'text-primary' : usernameState === 'taken' || usernameState === 'invalid' ? 'text-destructive' : 'text-muted-foreground'}`}>{usernameMessage}</span>
        </Field>
      </div>
      <Field label="Email address"><input className={inputClass} name="email" type="email" autoComplete="email" maxLength={254} required /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Password" hint="Minimum 8 characters.">
          <input className={inputClass} name="password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="mt-2 flex items-center gap-2" aria-live="polite">
            <div className="grid flex-1 grid-cols-4 gap-1">{[0, 1, 2, 3].map((step) => <span key={step} className={`h-1.5 rounded-full ${strength.score > step ? 'bg-primary' : 'bg-muted'}`} />)}</div>
            <span className="text-xs text-muted-foreground">{password ? strength.label : 'Strength'}</span>
          </div>
        </Field>
        <Field label="Confirm password"><input className={inputClass} name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required /></Field>
      </div>
      <Field label="Professional role">
        <select className={inputClass} name="role" required defaultValue="">
          <option value="" disabled>Select your role</option>
          <option>Doctor</option><option>Nurse</option><option>Radiologist</option><option>Other healthcare professional</option>
        </select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Designation"><input className={inputClass} name="designation" maxLength={120} required /></Field>
        <Field label="Hospital or clinic"><input className={inputClass} name="hospital" maxLength={160} required /></Field>
        <Field label="City"><input className={inputClass} name="city" maxLength={100} required /></Field>
        <Field label="State"><input className={inputClass} name="state" maxLength={100} required /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone number (optional)" hint="Indian mobile number, with optional +91."><input className={inputClass} name="phone" type="tel" autoComplete="tel" placeholder="Enter Indian mobile number" /></Field>
        <Field label="Medical registration number (optional)" hint="Only administrators can see this."><input className={inputClass} name="registrationNumber" maxLength={120} /></Field>
      </div>
      <label className="flex items-start gap-3 rounded-xl border border-border p-3.5 text-sm leading-6">
        <input type="checkbox" checked={phoneVisible} onChange={(e) => setPhoneVisible(e.target.checked)} className="mt-1 size-4 accent-primary" />
        <span>Show my phone number to other verified healthcare professionals</span>
      </label>
      <label className="flex items-start gap-3 text-sm leading-6">
        <input type="checkbox" name="termsAccepted" required className="mt-1 size-4 accent-primary" />
        <span>I agree to the <Link href="/terms" className="font-medium text-primary underline">Terms</Link> and <Link href="/privacy" className="font-medium text-primary underline">Privacy Policy</Link> and I will share anonymised information only.</span>
      </label>
      <CaptchaWidget onToken={handleCaptcha} />
      <FormMessage error={result.error}>{result.message}</FormMessage>
      <SubmitButton pending={pending}>Create account</SubmitButton>
      <p className="text-center text-sm text-muted-foreground">Already registered? <Link href="/login" className="font-semibold text-primary hover:underline">Log in</Link></p>
    </form>
  </AuthPanel>;
}

function ResendConfirmation({ email, captchaToken }: { email: string; captchaToken: string }) {
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  async function resend() {
    setPending(true); setMessage('');
    try {
      const response = await fetch('/api/auth/resend', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, captchaToken }) });
      const data = await response.json() as { message?: string };
      setMessage(response.ok ? (data.message ?? 'Request received.') : (data.message ?? 'Could not resend the email.'));
    } catch { setMessage('Network error. Try again.'); }
    finally { setPending(false); }
  }
  return <div className="space-y-3">
    <button type="button" onClick={resend} disabled={pending} className="min-h-11 w-full rounded-xl border border-border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60">{pending ? 'Sending…' : 'Resend email'}</button>
    {message ? <p role="status" className="text-sm text-muted-foreground">{message}</p> : null}
  </div>;
}
