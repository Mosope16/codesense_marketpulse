'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, GitPullRequest, RefreshCw } from 'lucide-react';
import { listReviews, type ReviewRecord, type ReviewStatus } from '@/lib/reviewApi';

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; reviews: ReviewRecord[] };

const statusMeta = {
  pending: { label: 'Queued', style: 'border-white/20 bg-white/[0.05] text-white/80' },
  in_progress: { label: 'In progress', style: 'border-white/30 bg-white/10 text-white' },
  completed: {
    label: 'Completed',
    style: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300',
  },
  failed: { label: 'Failed', style: 'border-rose-400/25 bg-rose-500/10 text-rose-300' },
} satisfies Record<ReviewStatus, { label: string; style: string }>;

export default function ReviewsQueuePage() {
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const reviews = await listReviews();
      setState({ status: 'ready', reviews });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Could not load reviews.';
      setState({ status: 'error', message });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="min-h-full bg-black px-5 py-8 text-white md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#9a9a9a]">
              CodeSense / Review queue
            </p>
            <h1 className="text-[clamp(1.9rem,3.4vw,2.6rem)] font-medium leading-[1.08] tracking-[-0.04em] text-white">
              Reviews
            </h1>
            <p className="mt-2 text-sm text-[#9a9a9a]">
              Review records and comments loaded directly from the CodeSense API.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void load();
            }}
            className="aw-btn-ghost h-9 px-3.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        <section className="aw-surface overflow-hidden">
          {state.status === 'loading' && (
            <div className="px-6 py-16 text-center text-xs text-[#9a9a9a]">Loading reviews…</div>
          )}

          {state.status === 'error' && (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-white">Could not load reviews</p>
              <p className="mx-auto mt-2 max-w-lg text-xs text-[#9a9a9a]">{state.message}</p>
              <Link href="/install" className="aw-btn-ghost mt-5 h-9 px-4 text-xs">
                Manage GitHub connection
              </Link>
            </div>
          )}

          {state.status === 'ready' && state.reviews.length === 0 && (
            <div className="p-7 md:p-9">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white">
                <GitPullRequest className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-sm font-medium text-white">No reviews yet</h2>
              <p className="mt-2 max-w-2xl text-xs leading-6 text-[#9a9a9a]">
                Run a review on any open pull request to see it tracked here.
              </p>
              <Link href="/pull-requests" className="aw-btn-ghost mt-5 h-9 px-4 text-xs">
                Go to pull requests <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}

          {state.status === 'ready' && state.reviews.length > 0 && (
            <ul className="divide-y divide-white/[0.06]">
              {state.reviews.map((review) => {
                const badge = statusMeta[review.status];
                return (
                  <li key={review.id}>
                    <Link
                      href={`/reviews/${encodeURIComponent(review.id)}`}
                      className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-white/[0.03]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-white">
                            {review.repo_owner}/{review.repo_name}#{review.pr_number}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium ${badge.style}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-[11px] text-[#9a9a9a]">
                          Commit {review.commit_sha.slice(0, 12)} · Created{' '}
                          {new Date(review.created_at).toLocaleString()}
                          {review.completed_at
                            ? ` · Completed ${new Date(review.completed_at).toLocaleString()}`
                            : ''}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/75">
                        View review <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
