import 'server-only';
import { trustedSiteOrigin } from '@/lib/security/redirects';

export function getSiteUrl(): string {
  return trustedSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL, process.env.VERCEL_URL);
}

export { safeInternalPath } from '@/lib/security/redirects';
