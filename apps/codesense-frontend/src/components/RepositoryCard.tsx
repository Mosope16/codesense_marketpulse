'use client';

import Link from 'next/link';
import { ArrowUpRight, GitBranch, Globe, LockKeyhole, Sparkles } from 'lucide-react';
import { Badge } from '@portfolio/ui/components/badge';
import { Card, CardContent, CardFooter, CardHeader } from '@portfolio/ui/components/card';
import type { Repository } from '@/types/repository';

interface RepositoryCardProps {
  repo: Repository;
  onToggleReview?: (enabled: boolean) => void;
  isUpdating?: boolean;
}

export function RepositoryCard({ repo, onToggleReview, isUpdating = false }: RepositoryCardProps) {
  const isConfigured = repo.reviewConfigStatus === 'configured';
  const VisibilityIcon = repo.visibility === 'private' ? LockKeyhole : Globe;

  return (
    <Card className="overflow-hidden border-border bg-card transition-colors hover:border-[#3a4552]">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#303a47] bg-[#19202a] font-mono text-[11px] font-semibold text-indigo-200">
              {repo.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold text-foreground">{repo.name}</p>
              <p className="mt-1 text-[9px] text-muted-foreground">{repo.owner} · connected repository</p>
            </div>
          </div>
          <Badge variant={isConfigured ? 'success' : repo.reviewConfigStatus === 'error' ? 'destructive' : 'warning'} className="shrink-0 text-[9px]">
            {isConfigured ? 'Ready' : repo.reviewConfigStatus === 'error' ? 'Needs attention' : 'Setup needed'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pb-4">
        <p className="min-h-8 text-[10px] leading-4 text-muted-foreground">{repo.description ?? 'No repository description provided.'}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-3 text-[9px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-mono"><GitBranch className="h-3 w-3 text-[#8997a7]" aria-hidden="true" />{repo.defaultBranch}</span>
          <span className="inline-flex items-center gap-1.5"><VisibilityIcon className="h-3 w-3 text-[#8997a7]" aria-hidden="true" />{repo.visibility}</span>
          <span>{repo.lastActivity ? `Active ${new Date(repo.lastActivity).toLocaleDateString()}` : 'Activity unknown'}</span>
        </div>
      </CardContent>
      <CardFooter className="flex items-center justify-between gap-3 border-t border-border bg-[#0f1318] py-3">
        <button
          type="button"
          role="switch"
          aria-checked={repo.automatedReviews}
          aria-label={`Automated reviews for ${repo.name}`}
          disabled={isUpdating}
          onClick={() => onToggleReview?.(!repo.automatedReviews)}
          className="group flex items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60"
        >
          <span className={`relative h-4 w-7 rounded-full transition-colors ${repo.automatedReviews ? 'bg-emerald-400/80' : 'bg-[#394350]'}`}>
            <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-transform ${repo.automatedReviews ? 'translate-x-3.5' : 'translate-x-0.5'}`} />
          </span>
          <span className="text-[9px] text-muted-foreground">
            AI review <span className={repo.automatedReviews ? 'text-emerald-200' : 'text-[#8995a2]'}>{repo.automatedReviews ? 'on' : 'off'}</span>
          </span>
        </button>
        <Link href={repo.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[9px] text-[#99a6b5] transition-colors hover:text-white">
          <Sparkles className="h-3 w-3 text-indigo-200" aria-hidden="true" />
          GitHub
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </CardFooter>
    </Card>
  );
}
