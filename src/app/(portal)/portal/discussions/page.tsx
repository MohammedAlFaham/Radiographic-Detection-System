import { DiscussionsClient } from '@/components/discussions/DiscussionsClient';
import { getDiscussionsPageData } from '@/lib/discussions/queries';

export const dynamic = 'force-dynamic';

export default async function DiscussionsPage() {
  const data = await getDiscussionsPageData();
  return (
    <DiscussionsClient
      posts={data.posts}
      trending={data.trending}
      currentUserId={data.currentUserId}
      error={data.error}
      trendError={data.trendError}
    />
  );
}
