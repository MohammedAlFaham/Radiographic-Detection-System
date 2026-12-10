import { MyReportsClient } from '@/components/reports/MyReportsClient';
import { getMyErrorReports } from '@/lib/reports/queries';

export default async function MyReportsPage() {
  const data = await getMyErrorReports();
  return <MyReportsClient reports={data.reports} error={data.error} />;
}
