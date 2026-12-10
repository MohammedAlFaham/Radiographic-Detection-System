import { ReportPageContent } from '@/components/reports/ReportPageContent';
import { getCurrentAccount } from '@/lib/supabase/account';

export default async function ReportPage() {
  const account = await getCurrentAccount();

  return account?.profile ? (
    <ReportPageContent
      reporterName={account.profile.full_name}
      reporterRole={account.profile.role}
    />
  ) : (
    <section className="mx-auto max-w-4xl px-4 py-10"><p role="alert" className="rounded-xl border border-destructive/30 p-4 text-sm text-destructive">Your account details could not be loaded. Please sign in again.</p></section>
  );
}
