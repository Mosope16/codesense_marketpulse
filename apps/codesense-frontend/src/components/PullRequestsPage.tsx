'use client';

import Link from 'next/link';
import { useState } from 'react';
import { GitPullRequest, Search, SlidersHorizontal } from 'lucide-react';
import PullRequestTable, { type PRFilter } from './PullRequestTable';

const filters: { id: PRFilter; label: string }[] = [
  { id: 'all', label: 'All pull requests' },
  { id: 'awaiting', label: 'Awaiting review' },
  { id: 'reviewing', label: 'Reviewing' },
  { id: 'completed', label: 'Completed' },
  { id: 'failed', label: 'Failed' },
];

export default function PullRequestsPage({ query = '' }: { query?: string }) {
  const [filter, setFilter] = useState<PRFilter>('all');

  return (
    <div className="min-h-full bg-[#0b0d10] px-5 pb-10 pt-7 text-[#e9edf3] md:px-8">
      <div className="mx-auto max-w-[1400px]">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">GitHub / Incoming changes</p>
            <h1 className="text-3xl font-semibold tracking-[-0.045em]">Pull requests</h1>
            <p className="mt-2 text-[12px] text-[#8692a1]">Track what CodeSense is reviewing and what needs a human pass.</p>
          </div>
          <Link href="/reviews" className="inline-flex items-center gap-2 rounded-lg border border-[#303a47] bg-[#141920] px-3 py-2 text-[10px] text-[#cbd3dd] transition-colors hover:border-indigo-300/30 hover:text-white">
            <GitPullRequest className="h-3.5 w-3.5 text-indigo-200" aria-hidden="true" />
            Open review queue
          </Link>
        </header>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-[#252d38] bg-[#10141a] p-1" role="group" aria-label="Filter pull requests by review status">
            {filters.map(({ id, label }) => (
              <button
                type="button"
                key={id}
                onClick={() => setFilter(id)}
                aria-pressed={filter === id}
                className={`shrink-0 rounded-md px-3 py-1.5 text-[10px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${filter === id ? 'bg-[#252c38] text-[#e7ecf3]' : 'text-[#8290a0] hover:text-[#d1d9e3]'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="inline-flex items-center gap-1.5 text-[9px] text-[#758292]"><SlidersHorizontal className="h-3 w-3" aria-hidden="true" /> Filters apply to review status and search.</span>
        </div>

        {query && (
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-indigo-300/20 bg-indigo-400/[0.06] px-3 py-2 text-[10px] text-indigo-100">
            <Search className="h-3 w-3" aria-hidden="true" />
            Showing results for <span className="font-mono font-semibold">“{query}”</span>
            <Link href="/pull-requests" className="ml-auto text-indigo-200 underline decoration-indigo-200/30 underline-offset-2">Clear search</Link>
          </div>
        )}

        <PullRequestTable statusFilter={filter} query={query} />
      </div>
    </div>
  );
}
