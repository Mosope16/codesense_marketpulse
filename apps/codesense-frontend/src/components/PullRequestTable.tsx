'use client';

import Link from 'next/link';
import { Badge } from '@portfolio/ui/components/badge';
import { Avatar } from '@portfolio/ui/components/avatar';
import { Card, CardHeader, CardContent, CardFooter } from '@portfolio/ui/components/card';

export type PRStatus = 'awaiting' | 'reviewing' | 'completed' | 'failed';
export type PRFilter = 'all' | PRStatus;

interface PullRequest {
  id: string;
  title: string;
  number: number;
  repo: string;
  owner: string;
  author: string;
  sourceBranch: string;
  targetBranch: string;
  changedFiles: number;
  addedLines: number;
  deletedLines: number;
  status: PRStatus;
  createdAt: string;
  reviewId?: string;
}

const mockPullRequests: PullRequest[] = [
  {
    id: '1',
    title: 'Add JWT authentication to the API gateway',
    number: 42,
    repo: 'codesense-platform',
    owner: 'acme',
    author: 'jane-dev',
    sourceBranch: 'feature/jwt-auth',
    targetBranch: 'main',
    changedFiles: 3,
    addedLines: 72,
    deletedLines: 8,
    status: 'reviewing',
    createdAt: '2024-06-01T10:00:00Z',
    reviewId: 'review-1',
  },
  {
    id: '2',
    title: 'Migrate analytics to Recharts',
    number: 31,
    repo: 'codesense-platform',
    owner: 'acme',
    author: 'sam-code',
    sourceBranch: 'feature/analytics-recharts',
    targetBranch: 'main',
    changedFiles: 8,
    addedLines: 210,
    deletedLines: 90,
    status: 'completed',
    createdAt: '2024-06-02T14:30:00Z',
  },
  {
    id: '3',
    title: 'Rotate service credentials on deploy',
    number: 38,
    repo: 'api-gateway',
    owner: 'acme',
    author: 'mika-ops',
    sourceBranch: 'security/credential-rotation',
    targetBranch: 'main',
    changedFiles: 6,
    addedLines: 86,
    deletedLines: 24,
    status: 'awaiting',
    createdAt: '2024-06-03T08:45:00Z',
  },
];

const statusToVariant: Record<PRStatus, 'default' | 'success' | 'warning' | 'destructive'> = {
  awaiting: 'default',
  reviewing: 'warning',
  completed: 'success',
  failed: 'destructive',
};

export default function PullRequestTable({ statusFilter = 'all', query = '' }: { statusFilter?: PRFilter; query?: string }) {
  const pullRequests = mockPullRequests.filter((pr) => {
    const matchesStatus = statusFilter === 'all' || pr.status === statusFilter;
    const searchable = `${pr.title} ${pr.repo} ${pr.author} ${pr.sourceBranch} ${pr.targetBranch}`.toLowerCase();
    return matchesStatus && searchable.includes(query.trim().toLowerCase());
  });

  return (
    <Card className="overflow-hidden border-border bg-card">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Pull requests</h3>
            <p className="mt-1 text-[10px] text-muted-foreground">{pullRequests.length} matching changes</p>
          </div>
          <span className="rounded-full border border-border px-2 py-1 font-mono text-[9px] text-muted-foreground">GitHub sync · live</span>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-y border-border bg-muted/40 text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                <th scope="col" className="px-4 py-2.5 font-medium">Pull request</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Repository</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Author</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Branches</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Files</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pullRequests.map((pr) => (
                <tr key={pr.id} className="transition-colors hover:bg-accent/50">
                  <td className="px-4 py-3.5">
                    <Link
                      href={pr.reviewId ? `/reviews/${pr.reviewId}` : `https://github.com/${pr.owner}/${pr.repo}/pull/${pr.number}`}
                      target={pr.reviewId ? undefined : '_blank'}
                      rel={pr.reviewId ? undefined : 'noreferrer'}
                      className="block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="block max-w-[280px] truncate font-medium text-foreground">{pr.title}</span>
                      <span className="mt-1 block font-mono text-[9px] text-muted-foreground">#{pr.number} · {pr.addedLines} additions · {pr.deletedLines} deletions</span>
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 font-mono text-[10px] text-muted-foreground">{pr.owner}/{pr.repo}</td>
                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-2">
                      <Avatar src={`https://github.com/${pr.author}.png?size=32`} alt={pr.author} fallback={pr.author.charAt(0)} />
                      <span className="text-[10px] text-foreground">{pr.author}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3.5 font-mono text-[9px] text-muted-foreground">
                    <span className="block max-w-[150px] truncate">{pr.sourceBranch}</span>
                    <span className="mt-1 block text-foreground/70">→ {pr.targetBranch}</span>
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-[10px] text-foreground">{pr.changedFiles}</td>
                  <td className="px-4 py-3.5 text-right">
                    <Badge variant={statusToVariant[pr.status]}>{pr.status}</Badge>
                  </td>
                </tr>
              ))}
              {pullRequests.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-xs text-muted-foreground">No pull requests match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
      <CardFooter className="justify-between border-t border-border text-[9px] text-muted-foreground">
        <span>Changed files and review status update from connected repositories.</span>
        <Link href="/reviews" className="text-indigo-300 hover:text-indigo-200">Review queue →</Link>
      </CardFooter>
    </Card>
  );
}