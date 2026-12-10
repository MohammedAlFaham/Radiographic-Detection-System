import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAccount } from '@/lib/admin/guard';

async function handle(_request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const access = await requireAdminAccount();
  if (!access.allowed) return NextResponse.json({ error: 'Access denied' }, { status: access.status });
  const { path } = await context.params;
  if (path.join('/') === 'access-check') return NextResponse.json({ ok: true, role: 'admin' });
  return NextResponse.json({ error: 'Not found' }, { status: 404 });
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
