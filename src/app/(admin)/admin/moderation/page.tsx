import { AdminModerationClient } from '@/components/admin/AdminModerationClient';
import { getAdminModerationData } from '@/lib/admin/moderation';

export default async function AdminModerationPage() {
  const data = await getAdminModerationData();
  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6"><header><p className="text-xs font-semibold uppercase tracking-wider text-primary">Admin Console</p><h1 className="mt-2 text-3xl font-bold">Moderate Discussions</h1><p className="mt-2 text-sm text-muted-foreground">Review community reports and moderate posts and comments. Every change is recorded in the audit log.</p></header>{data.error ? <p role="alert" className="text-sm text-destructive">{data.error}</p> : null}<AdminModerationClient posts={data.posts} comments={data.comments} reports={data.reports} /></main>;
}
