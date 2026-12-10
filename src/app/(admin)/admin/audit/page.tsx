import { requireAdminAccount } from '@/lib/admin/guard';

type AuditRow = { id: string; admin_id: string | null; action: string; target_table: string; target_id: string | null; details: unknown; created_at: string };

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<{ q?: string; table?: string }> }) {
  const access = await requireAdminAccount();
  if (!access.allowed) return <main className="p-8 text-sm">Access denied</main>;
  const params = await searchParams;
  const rows: AuditRow[] = [];
  for (let offset = 0; ; offset += 1000) {
    let query = access.account.supabase.from('audit_log').select('id,admin_id,action,target_table,target_id,details,created_at').order('created_at', { ascending: false });
    if (params.table?.trim()) query = query.eq('target_table', params.table.trim());
    const { data, error } = await query.range(offset, offset + 999);
    if (error) return <main className="mx-auto max-w-7xl px-4 py-7 text-sm text-destructive">Audit log could not be loaded.</main>;
    rows.push(...((data ?? []) as AuditRow[]));
    if (!data || data.length < 1000) break;
  }
  const needle = (params.q ?? '').trim().toLowerCase();
  const filtered = rows.filter((row) => !needle || `${row.action} ${row.target_table} ${row.target_id ?? ''}`.toLowerCase().includes(needle));
  const actorIds = [...new Set(filtered.map((row) => row.admin_id).filter(Boolean))] as string[];
  const actorNames = new Map<string, string>();
  for (let offset = 0; offset < actorIds.length; offset += 500) {
    const batch = actorIds.slice(offset, offset + 500);
    const profiles = await access.account.supabase.from('profiles').select('id,full_name').in('id', batch);
    if (profiles.error) return <main className="mx-auto max-w-7xl px-4 py-7 text-sm text-destructive">Admin names could not be loaded.</main>;
    for (const profile of profiles.data ?? []) actorNames.set(profile.id, profile.full_name);
  }
  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6"><header><p className="text-xs font-semibold uppercase tracking-wider text-primary">Admin Console</p><h1 className="mt-2 text-3xl font-bold">Audit Log</h1><p className="mt-2 text-sm text-muted-foreground">Append-only history of administrative changes and exports. Private field values are not recorded.</p></header>
    <form method="get" className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[1fr_220px_auto]"><input name="q" defaultValue={params.q} placeholder="Search action or target" className="min-h-11 rounded-xl border border-input bg-background px-3 text-sm"/><select name="table" defaultValue={params.table ?? ''} className="rounded-xl border border-input bg-background px-3 text-sm"><option value="">All target tables</option>{['profiles','profile_private','posts','comments','content_reports','error_reports','scan_reviews','articles','admin_export'].map((x) => <option key={x}>{x}</option>)}</select><button className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Filter</button></form>
    {filtered.length ? <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full min-w-[800px] text-left text-sm"><thead className="bg-muted text-xs text-muted-foreground"><tr><th className="p-3">When</th><th className="p-3">Admin</th><th className="p-3">Action</th><th className="p-3">Target</th><th className="p-3">Details</th></tr></thead><tbody>{filtered.map((row) => <tr key={row.id} className="border-t border-border"><td className="p-3">{new Date(row.created_at).toLocaleString()}</td><td className="p-3">{row.admin_id ? actorNames.get(row.admin_id) ?? 'Admin' : 'System'}</td><td className="p-3 font-medium">{row.action}</td><td className="p-3">{row.target_table}{row.target_id ? ` · ${row.target_id}` : ''}</td><td className="p-3 text-xs text-muted-foreground">{JSON.stringify(row.details)}</td></tr>)}</tbody></table></div> : <p className="rounded-xl border border-border p-6 text-sm text-muted-foreground">No data yet</p>}
  </main>;
}
