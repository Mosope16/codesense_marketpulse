'use client';

import Link from 'next/link';
import { GitPullRequest } from 'lucide-react';
import PullRequestTable from './PullRequestTable';

export default function PullRequestsPage() {
  return (
    <div className="min-h-full bg-black px-5 pb-12 pt-8 text-white md:px-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#9a9a9a]">
              [ 03 ] GitHub / Incoming changes
            </p>
            <h1 className="text-[clamp(1.9rem,3.4vw,2.6rem)] font-medium leading-[1.08] tracking-[-0.04em] text-white">
              Pull{' '}
              <em className="font-serif text-[1.12em] font-normal italic text-[#9a9a9a]">
                requests
              </em>
            </h1>
            <p className="mt-2 text-sm text-[#9a9a9a]">Review activity will appear here when the gateway exposes live pull request data.</p>
          </div>
          <Link href="/install" className="aw-btn-ghost h-10 px-4 text-xs">
            <GitPullRequest className="h-3.5 w-3.5" aria-hidden="true" />
            Manage GitHub connection
          </Link>
        </header>
        <PullRequestTable />
      </div>
    </div>
  );
}
