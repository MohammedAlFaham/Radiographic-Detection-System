import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAccount } from '@/lib/admin/guard';
import { toCsv } from '@/lib/security/csv';

async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<{ rows: T[]; error: string | null }> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 1000) {
    const result = await fetchPage(offset, offset + 999);
    if (result.error) return { rows: [], error: result.error.message };
    rows.push(...(result.data ?? []));
    if (!result.data || result.data.length < 1000) return { rows, error: null };
  }
}

export async function GET(_request: NextRequest, context: { params: Promise<{ dataset: string }> }) {
  const access = await requireAdminAccount();
  if (!access.allowed) return NextResponse.json({ error: 'Access denied' }, { status: access.status });
  const { dataset } = await context.params;
  const db = access.account.supabase;
  let headers: string[] = [];
  let rows: unknown[][] = [];
  let targetTable = dataset;

  if (dataset === 'reports') {
    const result = await fetchAllPages((from, to) => db.from('error_reports').select('reference_number,error_type,predicted,actual,reporter_id,created_at,status,description').order('created_at', { ascending: false }).range(from, to));
    if (result.error) return NextResponse.json({ error: 'Export could not be prepared.' }, { status: 500 });
    const data = result.rows;
    const reporterIds = [...new Set(data.map((row) => row.reporter_id).filter(Boolean))] as string[];
    const names = new Map<string, string>();
    for (let offset = 0; offset < reporterIds.length; offset += 500) {
      const batch = reporterIds.slice(offset, offset + 500);
      const profileResult = await db.from('profiles').select('id,full_name').in('id', batch);
      if (profileResult.error) return NextResponse.json({ error: 'Reporter details could not be loaded.' }, { status: 500 });
      for (const p of profileResult.data ?? []) names.set(p.id, p.full_name);
    }
    headers = ['Report ID', 'Type', 'Predicted', 'Actual', 'Reporter', 'Date', 'Status', 'Description'];
    rows = data.map((r) => [r.reference_number, r.error_type, r.predicted, r.actual, r.reporter_id ? names.get(r.reporter_id) ?? 'Deleted user' : 'Deleted user', r.created_at, r.status, r.description]);
    targetTable = 'error_reports';
  } else if (dataset === 'reviews') {
    const result = await fetchAllPages((from, to) => db.from('scan_reviews').select('scan_id,predicted_class,confirmed_class,model_confidence,doctor_id,created_at').order('created_at', { ascending: false }).range(from, to));
    if (result.error) return NextResponse.json({ error: 'Export could not be prepared.' }, { status: 500 });
    const data = result.rows;
    const doctorIds = [...new Set(data.map((row) => row.doctor_id).filter(Boolean))] as string[];
    const names = new Map<string, string>();
    for (let offset = 0; offset < doctorIds.length; offset += 500) {
      const batch = doctorIds.slice(offset, offset + 500);
      const profileResult = await db.from('profiles').select('id,full_name').in('id', batch);
      if (profileResult.error) return NextResponse.json({ error: 'Doctor details could not be loaded.' }, { status: 500 });
      for (const p of profileResult.data ?? []) names.set(p.id, p.full_name);
    }
    headers = ['Scan ID', 'Predicted', 'Doctor-confirmed', 'Model confidence', 'Doctor', 'Date'];
    rows = data.map((r) => [r.scan_id, r.predicted_class, r.confirmed_class, r.model_confidence, r.doctor_id ? names.get(r.doctor_id) ?? 'Deleted user' : 'Deleted user', r.created_at]);
    targetTable = 'scan_reviews';
  } else if (dataset === 'blind-spots') {
    const result = await fetchAllPages((from, to) => db.from('posts').select('title,category,combination_tag,confirmation_count,created_at').order('confirmation_count', { ascending: false }).range(from, to));
    if (result.error) return NextResponse.json({ error: 'Export could not be prepared.' }, { status: 500 });
    headers = ['Discussion', 'Category', 'Combination tag', 'Confirmations', 'Date'];
    rows = result.rows.map((r) => [r.title, r.category, r.combination_tag, r.confirmation_count, r.created_at]);
    targetTable = 'posts';
  } else {
    return NextResponse.json({ error: 'Unknown export.' }, { status: 404 });
  }

  const audit = await db.rpc('write_audit_log', {
    p_action: 'export.csv',
    p_target_table: targetTable,
    p_target_id: null,
    p_details: { format: 'csv', row_count: rows.length },
    p_actor_id: null,
  });
  if (audit.error) return NextResponse.json({ error: 'The export could not be audited, so it was not downloaded.' }, { status: 500 });

  const csv = `\uFEFF${toCsv(headers, rows)}`;
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="neuroforge-${dataset}.csv"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
