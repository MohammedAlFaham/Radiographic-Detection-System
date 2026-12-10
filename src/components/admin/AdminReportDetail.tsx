export function AdminReportDetail({ report }: { report: { reference_number: string; error_type: string; predicted: string | null; actual: string | null; description: string; created_at: string; reporter: { full_name: string; role: string } | null } }) {
  return <details className="rounded-xl border border-border bg-card p-4">
    <summary className="cursor-pointer text-sm font-semibold">{report.reference_number} · View user-submitted details</summary>
    <div className="mt-3 space-y-2 text-sm">
      <p><strong>Type:</strong> {report.error_type}</p>
      <p><strong>Predicted:</strong> {report.predicted || '—'}</p>
      <p><strong>Actual:</strong> {report.actual || '—'}</p>
      <p><strong>Reporter:</strong> {report.reporter ? `${report.reporter.full_name} (${report.reporter.role})` : 'Deleted user'}</p>
      <p><strong>Date:</strong> {new Date(report.created_at).toLocaleString()}</p>
      <p className="whitespace-pre-wrap rounded-lg bg-surface-subtle p-3">{report.description}</p>
    </div>
  </details>;
}
