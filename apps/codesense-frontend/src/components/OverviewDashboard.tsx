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
  { label: 'Connected repositories', icon: Layers3, value: 'repositories' },
  { label: 'Reviews', icon: GitPullRequest, value: '—' },
  { label: 'Findings', icon: ShieldAlert, value: '—' },
  { label: 'Review duration', icon: Clock3, value: '—' },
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
    <div className="min-h-full bg-black px-5 pb-12 pt-8 text-white md:px-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#9a9a9a]">
              [ 01 ] CodeSense / Workspace
            </p>
            <h1 className="text-[clamp(1.9rem,3.4vw,2.6rem)] font-medium leading-[1.08] tracking-[-0.04em] text-white">
              Review{' '}
              <em className="font-serif text-[1.12em] font-normal italic text-[#9a9a9a]">
                signal
              </em>
            </h1>
            <p className="mt-2 text-sm text-[#9a9a9a]">
              Live repository connections, with review metrics shown only when the API provides them.
            </p>
          </div>
          <Link href="/install" className="aw-btn-solid h-10 px-4 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Connect a repository</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </header>

        <section aria-label="Workspace statistics" className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map(({ label, icon: Icon, value }) => (
            <article key={label} className="aw-surface p-5 transition-colors hover:border-white/20">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#9a9a9a]">{label}</p>
                  <p className="mt-3 font-mono text-3xl font-normal tracking-[-0.05em] text-white tabular-nums">
                    {value === 'repositories' ? repositoryCount : value}
                  </p>
                  <p className="mt-1.5 text-[11px] text-white/45">
                    {value === 'repositories'
                      ? repositoryState.status === 'error'
                        ? 'Unable to load from GitHub'
                        : repositoryState.status === 'ready' && !repositoryState.hasInstallation
                          ? 'Install the GitHub App to connect repositories'
                          : 'From GitHub installation'
                      : 'Not available from the current API'}
                  </p>
                </div>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white/75">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
            </article>
          ))}
        </section>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
          <section className="aw-surface min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
              <div>
                <h2 className="text-sm font-medium text-white">Review activity</h2>
                <p className="mt-0.5 text-xs text-[#9a9a9a]">Review history and trend data are not exposed by the gateway yet.</p>
              </div>
              <Link href="/analytics" className="text-xs font-medium text-white/75 transition-colors hover:text-white">
                Analytics details →
              </Link>
            </div>
            <div className="flex min-h-[260px] items-center justify-center px-6 text-center">
              <p className="max-w-sm text-xs leading-6 text-[#9a9a9a]">
                No activity chart is shown until CodeSense can load real review history. This avoids presenting sample metrics as workspace data.
              </p>
            </div>
          </section>

          <section className="aw-surface overflow-hidden">
            <div className="flex items-start justify-between border-b border-white/[0.08] px-5 py-4">
              <div>
                <h2 className="text-sm font-medium text-white">Connected repositories</h2>
                <p className="mt-0.5 text-xs text-[#9a9a9a]">Loaded from your GitHub App installation</p>
              </div>
              <Link href="/repositories" className="text-xs font-medium text-white/75 transition-colors hover:text-white">
                Manage →
              </Link>
            </div>
            <div className="divide-y divide-white/[0.07] px-5">
              {repositoryState.status === 'loading' && (
                <p className="py-10 text-center text-xs text-[#9a9a9a]" role="status">Loading repositories…</p>
              )}
              {repositoryState.status === 'error' && (
                <div className="py-8 text-center">
                  <p className="text-xs text-rose-200">{repositoryState.message}</p>
                  <Link href="/install" className="mt-3 inline-flex text-xs font-medium text-white/80 hover:text-white">
                    Check GitHub connection →
                  </Link>
                </div>
              )}
              {repositoryState.status === 'ready' && repositoryState.repositories.length === 0 && (
                <div className="py-10 text-center">
                  <p className="text-xs text-[#9a9a9a]">
                    {repositoryState.hasInstallation
                      ? 'No repositories are enabled for automated reviews.'
                      : 'No repositories are connected to this workspace yet.'}
                  </p>
                  <Link href="/install" className="mt-3 inline-flex text-xs font-medium text-white hover:opacity-80">
                    {repositoryState.hasInstallation ? 'Select repositories →' : 'Install GitHub App →'}
                  </Link>
                </div>
              )}
              {repositoryState.status === 'ready' && repositoryState.repositories.slice(0, 5).map((repository) => (
                <a
                  key={repository.id}
                  href={repository.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 py-4 transition-colors hover:bg-white/[0.02]"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-xs text-white/90">{repository.owner}/{repository.name}</span>
                    <span className="mt-1 block text-[11px] text-[#9a9a9a]">{repository.defaultBranch} · {repository.visibility}</span>
                  </span>
                  <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium ${repository.automatedReviews ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300' : 'border-white/15 text-[#9a9a9a]'}`}>
                    {repository.automatedReviews ? 'Reviews on' : 'Reviews off'}
                  </span>
                </a>
              ))}
            </div>
          </section>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <section className="aw-surface overflow-hidden">
            <div className="border-b border-white/[0.08] px-5 py-4">
              <h2 className="text-sm font-medium text-white">Pull requests</h2>
              <p className="mt-0.5 text-xs text-[#9a9a9a]">The current gateway does not provide a pull-request listing endpoint.</p>
            </div>
            <div className="flex min-h-28 items-center justify-between gap-4 px-5 py-4">
              <p className="text-xs leading-5 text-[#9a9a9a]">Pull requests received by webhooks can be reviewed, but a live queue is not available yet.</p>
              <Link href="/pull-requests" className="shrink-0 text-xs font-medium text-white/80 hover:text-white">
                View queue →
              </Link>
            </div>
          </section>
          <section className="aw-surface overflow-hidden">
            <div className="border-b border-white/[0.08] px-5 py-4">
              <h2 className="text-sm font-medium text-white">AI findings</h2>
              <p className="mt-0.5 text-xs text-[#9a9a9a]">Finding summaries are not available without a review feed.</p>
            </div>
            <div className="flex min-h-28 items-center px-5 py-4">
              <p className="text-xs leading-5 text-[#9a9a9a]">Open an individual review to see comments returned by the review API.</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
