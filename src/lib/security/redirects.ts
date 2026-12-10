const INTERNAL_ORIGIN = 'https://neuroforge-internal.invalid';
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Restrict auth callback destinations to local portal or password-reset routes. */
export function safeInternalPath(value: string | null | undefined, fallback = '/portal'): string {
  if (!value || value.length > 1024 || CONTROL_CHARS.test(value) || value.includes('\\')) return fallback;
  if (!value.startsWith('/') || value.startsWith('//')) return fallback;

  let parsed: URL;
  try {
    parsed = new URL(value, INTERNAL_ORIGIN);
  } catch {
    return fallback;
  }
  if (parsed.origin !== INTERNAL_ORIGIN || parsed.username || parsed.password) return fallback;

  let decodedPath = parsed.pathname;
  try { decodedPath = decodeURIComponent(parsed.pathname); } catch { return fallback; }
  if (decodedPath.includes('\\') || decodedPath.startsWith('//') || CONTROL_CHARS.test(decodedPath)) return fallback;
  if (decodedPath.split('/').some((segment) => segment === '.' || segment === '..')) return fallback;

  const allowed = decodedPath === '/portal' || decodedPath.startsWith('/portal/') || decodedPath === '/reset-password';
  if (!allowed) return fallback;
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function trustedSiteOrigin(configured?: string | null, vercelHost?: string | null): string {
  const raw = configured?.trim();
  if (raw) {
    let parsed: URL;
    try { parsed = new URL(raw); } catch { throw new Error('NEXT_PUBLIC_SITE_URL must be a valid origin.'); }
    const localHttp = parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname);
    if ((!localHttp && parsed.protocol !== 'https:') || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) {
      throw new Error('NEXT_PUBLIC_SITE_URL must be an HTTPS origin (HTTP is allowed for localhost only).');
    }
    return parsed.origin;
  }
  const host = vercelHost?.trim();
  if (host && /^[a-z0-9.-]+\.vercel\.app$/i.test(host)) return `https://${host}`;
  return 'http://localhost:3000';
}
