'use client';

import Link from 'next/link';
import { GitPullRequest } from 'lucide-react';
import PullRequestTable from './PullRequestTable';

export default function PullRequestsPage() {
  return (
    <div className="min-h-full bg-[#0b0d10] px-5 pb-10 pt-7 text-[#e9edf3] md:px-8">
      <div className="mx-auto max-w-[1400px]">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">GitHub / Incoming changes</p>
            <h1 className="text-3xl font-semibold tracking-[-0.045em]">Pull requests</h1>
            <p className="mt-2 text-[12px] text-[#8692a1]">Review activity will appear here when the gateway exposes live pull request data.</p>
          </div>
          <Link href="/install" className="inline-flex items-center gap-2 rounded-lg border border-[#303a47] bg-[#141920] px-3 py-2 text-[10px] text-[#cbd3dd] transition-colors hover:border-indigo-300/30 hover:text-white">
            <GitPullRequest className="h-3.5 w-3.5 text-indigo-200" aria-hidden="true" />
            Manage GitHub connection
          </Link>
        </header>
        <PullRequestTable />
      </div>
    </div>
  );
}
