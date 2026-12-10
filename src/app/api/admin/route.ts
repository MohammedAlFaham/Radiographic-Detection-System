import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAccount } from '@/lib/admin/guard';

async function handle(_request: NextRequest) {
  const access = await requireAdminAccount();
  if (!access.allowed) return NextResponse.json({ error: 'Access denied' }, { status: access.status });
  return NextResponse.json({ ok: true, role: 'admin' });
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
