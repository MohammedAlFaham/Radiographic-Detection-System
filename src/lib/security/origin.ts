/** A browser write request must prove it originated from this exact site. */
export function isSameOriginWrite(origin: string | null, fetchSite: string | null, expectedOrigin: string): boolean {
  if (origin) {
    try { return new URL(origin).origin === expectedOrigin; }
    catch { return false; }
  }
  return fetchSite === 'same-origin';
}
