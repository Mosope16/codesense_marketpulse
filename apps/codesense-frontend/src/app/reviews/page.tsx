import Link from 'next/link';
import { ArrowRight, GitPullRequest } from 'lucide-react';

export default function ReviewsQueuePage() {
  return (
    <div className="min-h-full bg-[#0b0d10] px-5 py-8 text-[#e9edf3] md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">CodeSense / Review queue</p>
          <h1 className="text-3xl font-semibold tracking-[-0.045em]">Reviews</h1>
          <p className="mt-2 text-sm text-[#8d99a7]">Review records and comments loaded directly from the CodeSense API.</p>
        </div>

        <section className="rounded-xl border border-[#252d38] bg-[#10141a] p-6 md:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-indigo-300/20 bg-indigo-400/10 text-indigo-200">
            <GitPullRequest className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-sm font-semibold text-[#e5eaf1]">The review queue API is not available yet</h2>
          <p className="mt-2 max-w-2xl text-[11px] leading-5 text-[#8793a1]">
            The gateway can retrieve one review when its ID is known, but it does not currently expose an endpoint to list all reviews. This page will not invent queue items or activity counts.
          </p>
          <Link href="/pull-requests" className="mt-5 inline-flex items-center gap-2 rounded-lg border border-[#303a47] bg-[#171d25] px-3 py-2 text-[10px] font-medium text-[#d9e0e9] hover:border-indigo-300/40">
            Pull request status <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </div>
  );
}
