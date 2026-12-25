import Link from 'next/link';
import { ArrowRight, GitPullRequest } from 'lucide-react';

export default function ReviewsQueuePage() {
  return (
    <div className="min-h-full bg-black px-5 py-8 text-white md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#9a9a9a]">
            CodeSense / Review queue
          </p>
          <h1 className="text-[clamp(1.9rem,3.4vw,2.6rem)] font-medium leading-[1.08] tracking-[-0.04em] text-white">
            Reviews
          </h1>
          <p className="mt-2 text-sm text-[#9a9a9a]">Review records and comments loaded directly from the CodeSense API.</p>
        </div>

        <section className="aw-surface p-7 md:p-9">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white">
            <GitPullRequest className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-sm font-medium text-white">The review queue API is not available yet</h2>
          <p className="mt-2 max-w-2xl text-xs leading-6 text-[#9a9a9a]">
            The gateway can retrieve one review when its ID is known, but it does not currently expose an endpoint to list all reviews. This page will not invent queue items or activity counts.
          </p>
          <Link href="/pull-requests" className="aw-btn-ghost mt-5 h-9 px-4 text-xs">
            Pull request status <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </div>
  );
}
