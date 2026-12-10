import { DiscussionsClient } from '@/components/discussions/DiscussionsClient';
import { getMyDiscussionPosts } from '@/lib/discussions/queries';

export const dynamic = 'force-dynamic';

export default async function MyPostsPage() {
  const data = await getMyDiscussionPosts();
  return (
    <DiscussionsClient
      posts={data.posts}
      trending={{ mostDiscussed: [], mostUpvoted: [], mostConfirmed: [], frequentlyReportedCombinations: [] }}
      currentUserId={data.currentUserId ?? ''}
      error={data.error}
      initialView="mine"
    />
  );
}
