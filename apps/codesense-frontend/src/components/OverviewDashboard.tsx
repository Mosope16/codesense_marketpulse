'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  Clock3,
  GitPullRequest,
  Layers3,
  ShieldAlert,
} from 'lucide-react';
import { getGitHubRepositories } from '@/lib/githubApi';
import type { Repository } from '@/types/repository';

type RepositoryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; repositories: Repository[]; hasInstallation: boolean };

const statCards = [
  { label: 'Connected repositories', icon: Layers3, color: 'text-indigo-200', value: 'repositories' },
  { label: 'Reviews', icon: GitPullRequest, color: 'text-emerald-200', value: '—' },
  { label: 'Findings', icon: ShieldAlert, color: 'text-amber-200', value: '—' },
  { label: 'Review duration', icon: Clock3, color: 'text-sky-200', value: '—' },
] as const;

export default function OverviewDashboard() {
  const [repositoryState, setRepositoryState] = useState<RepositoryState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    getGitHubRepositories().then(
      ({ repositories, installation_id }) => {
        if (active) setRepositoryState({
          status: 'ready',
          repositories,
          hasInstallation: installation_id !== null,
        });
      },
      (error: unknown) => {
        if (active) {
          setRepositoryState({
            status: 'error',
            message: error instanceof Error ? error.message : 'Could not load connected repositories.',
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const repositoryCount = repositoryState.status === 'ready'
    ? repositoryState.repositories.length.toString()
    : repositoryState.status === 'loading' ? '…' : '—';

  return (
    <div className="min-h-full bg-[#0b0d10] px-5 pb-10 pt-7 text-[#e9edf3] md:px-8">
      <div className="mx-auto max-w-[1500px]">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">CodeSense / Workspace</p>
            <h1 className="text-3xl font-semibold tracking-[-0.045em]">Review signal</h1>
            <p className="mt-2 text-[12px] text-[#8692a1]">Live repository connections, with review metrics shown only when the API provides them.</p>
          </div>
          <Link href="/install" className="inline-flex items-center gap-2 rounded-lg border border-[#343e4b] bg-[#171d25] px-3.5 py-2.5 text-[10px] font-medium text-[#d9e0e9] transition-colors hover:border-indigo-300/40 hover:bg-[#1d2430] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
            <Bot className="h-3.5 w-3.5 text-indigo-200" aria-hidden="true" />
            Connect a repository
            <ArrowRight className="h-3 w-3 text-[#8794a2]" aria-hidden="true" />
          </Link>
        </header>

        <section aria-label="Workspace statistics" className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map(({ label, icon: Icon, color, value }) => (
            <article key={label} className="rounded-xl border border-[#252d38] bg-[#11161d] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] text-[#8390a0]">{label}</p>
                  <p className="mt-3 font-mono text-2xl tracking-[-0.06em] text-[#f0f3f7]">
                    {value === 'repositories' ? repositoryCount : value}
                  </p>
                  <p className="mt-1 text-[9px] text-[#6f7d8c]">
                    {value === 'repositories'
                      ? repositoryState.status === 'error'
                        ? 'Unable to load from GitHub'
                        : repositoryState.status === 'ready' && !repositoryState.hasInstallation
                          ? 'Install the GitHub App to connect repositories'
                          : 'From GitHub installation'
                      : 'Not available from the current API'}
                  </p>
                </div>
                <Icon className={`h-4 w-4 ${color}`} aria-hidden="true" />
              </div>
            </article>
          ))}
        </section>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
          <section className="min-w-0 rounded-xl border border-[#252d38] bg-[#10141a]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252d38] px-4 py-4">
              <div>
                <h2 className="text-[12px] font-semibold text-[#e0e6ee]">Review activity</h2>
                <p className="mt-1 text-[10px] text-[#788595]">Review history and trend data are not exposed by the gateway yet.</p>
              </div>
              <Link href="/analytics" className="text-[9px] text-indigo-200 hover:text-indigo-100">Analytics details →</Link>
            </div>
            <div className="flex min-h-[250px] items-center justify-center px-6 text-center">
              <p className="max-w-sm text-[11px] leading-5 text-[#8290a0]">
                No activity chart is shown until CodeSense can load real review history. This avoids presenting sample metrics as workspace data.
              </p>
            </div>
          </section>

          <section className="rounded-xl border border-[#252d38] bg-[#10141a]">
            <div className="flex items-start justify-between border-b border-[#252d38] px-4 py-4">
              <div>
                <h2 className="text-[12px] font-semibold text-[#e0e6ee]">Connected repositories</h2>
                <p className="mt-1 text-[10px] text-[#788595]">Loaded from your GitHub App installation</p>
              </div>
              <Link href="/repositories" className="text-[9px] text-indigo-200 hover:text-indigo-100">Manage →</Link>
            </div>
            <div className="divide-y divide-[#242c36] px-4">
              {repositoryState.status === 'loading' && (
                <p className="py-8 text-center text-[10px] text-[#8290a0]" role="status">Loading repositories…</p>
              )}
              {repositoryState.status === 'error' && (
                <div className="py-7 text-center">
                  <p className="text-[10px] text-rose-200">{repositoryState.message}</p>
                  <Link href="/install" className="mt-3 inline-flex text-[10px] text-indigo-200 hover:text-indigo-100">Check GitHub connection →</Link>
                </div>
              )}
              {repositoryState.status === 'ready' && repositoryState.repositories.length === 0 && (
                <div className="py-8 text-center">
                  <p className="text-[10px] text-[#8290a0]">
                    {repositoryState.hasInstallation
                      ? 'No repositories are enabled for automated reviews.'
                      : 'No repositories are connected to this workspace yet.'}
                  </p>
                  <Link href="/install" className="mt-3 inline-flex text-[10px] text-indigo-200 hover:text-indigo-100">
                    {repositoryState.hasInstallation ? 'Select repositories →' : 'Install GitHub App →'}
                  </Link>
                </div>
              )}
              {repositoryState.status === 'ready' && repositoryState.repositories.slice(0, 5).map((repository) => (
                <a key={repository.id} href={repository.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 py-4 transition-colors hover:bg-[#141a22]">
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-[10px] text-[#d5dce5]">{repository.owner}/{repository.name}</span>
                    <span className="mt-1 block text-[9px] text-[#738090]">{repository.defaultBranch} · {repository.visibility}</span>
                  </span>
                  <span className={`shrink-0 rounded-full border px-2 py-1 text-[9px] ${repository.automatedReviews ? 'border-emerald-300/20 bg-emerald-400/10 text-emerald-200' : 'border-[#343e4b] text-[#8290a0]'}`}>
                    {repository.automatedReviews ? 'Reviews on' : 'Reviews off'}
                  </span>
                </a>
              ))}
            </div>
          </section>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <section className="rounded-xl border border-[#252d38] bg-[#10141a]">
            <div className="border-b border-[#252d38] px-4 py-4">
              <h2 className="text-[12px] font-semibold text-[#e0e6ee]">Pull requests</h2>
              <p className="mt-1 text-[10px] text-[#788595]">The current gateway does not provide a pull-request listing endpoint.</p>
            </div>
            <div className="flex min-h-28 items-center justify-between gap-4 px-4 py-4">
              <p className="text-[10px] leading-5 text-[#8290a0]">Pull requests received by webhooks can be reviewed, but a live queue is not available yet.</p>
              <Link href="/pull-requests" className="shrink-0 text-[9px] text-indigo-200 hover:text-indigo-100">View queue →</Link>
            </div>
          </section>
          <section className="rounded-xl border border-[#252d38] bg-[#10141a]">
            <div className="border-b border-[#252d38] px-4 py-4">
              <h2 className="text-[12px] font-semibold text-[#e0e6ee]">AI findings</h2>
              <p className="mt-1 text-[10px] text-[#788595]">Finding summaries are not available without a review feed.</p>
            </div>
            <div className="flex min-h-28 items-center px-4 py-4">
              <p className="text-[10px] leading-5 text-[#8290a0]">Open an individual review to see comments returned by the review API.</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
