import { NextResponse, type NextRequest } from 'next/server';
import { isSameOriginWrite } from '@/lib/security/origin';

export function rejectCrossOrigin(request: NextRequest) {
  if (isSameOriginWrite(
    request.headers.get('origin'),
    request.headers.get('sec-fetch-site'),
    request.nextUrl.origin,
  )) return null;
  return NextResponse.json({ ok: false, message: 'Request origin was not accepted.' }, { status: 403 });
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ ok: false, message }, { status });
}
