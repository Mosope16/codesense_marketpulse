import PullRequestsPage from '@/components/PullRequestsPage';

export default function PullRequestsRoute({
  searchParams,
}: {
  searchParams: { q?: string | string[] };
}) {
  const searchValue = searchParams.q;
  const query = Array.isArray(searchValue) ? searchValue[0] ?? '' : searchValue ?? '';

  return <PullRequestsPage key={query} query={query} />;
}
