"use client";

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';

type Provider = 'turnstile' | 'hcaptcha';

type CaptchaWindow = Window & {
  turnstile?: {
    render: (container: HTMLElement, options: Record<string, unknown>) => string;
    remove: (widgetId: string) => void;
  };
  hcaptcha?: {
    render: (container: HTMLElement, options: Record<string, unknown>) => string;
    remove: (widgetId: string) => void;
  };
};

const enabled = process.env.NEXT_PUBLIC_AUTH_CAPTCHA_ENABLED === 'true';
const provider = (process.env.NEXT_PUBLIC_AUTH_CAPTCHA_PROVIDER || 'turnstile') as Provider;
const siteKey = provider === 'hcaptcha'
  ? process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY
  : process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export function CaptchaWidget({ onToken }: { onToken: (token: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    if (!enabled || !siteKey || !scriptReady || !containerRef.current) return;
    const captchaWindow = window as CaptchaWindow;
    const api = provider === 'hcaptcha' ? captchaWindow.hcaptcha : captchaWindow.turnstile;
    if (!api) return;

    widgetIdRef.current = api.render(containerRef.current, {
      sitekey: siteKey,
      callback: (token: string) => onToken(token),
      'expired-callback': () => onToken(''),
      'error-callback': () => onToken(''),
      theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
    });

    return () => {
      if (widgetIdRef.current) api.remove(widgetIdRef.current);
      widgetIdRef.current = null;
      onToken('');
    };
  }, [onToken, scriptReady]);

  if (!enabled) return null;
  if (!siteKey) {
    return <p className="text-sm text-destructive">CAPTCHA is enabled, but its public site key is missing from the environment.</p>;
  }

  const src = provider === 'hcaptcha'
    ? 'https://js.hcaptcha.com/1/api.js?render=explicit'
    : 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

  return (
    <div className="space-y-2">
      <Script src={src} strategy="afterInteractive" onLoad={() => setScriptReady(true)} />
      <div ref={containerRef} aria-label="CAPTCHA verification" />
    </div>
  );
}
