'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bot, Clock3, GitPullRequest, Layers3, ShieldAlert } from 'lucide-react';
import {
  getGitHubPullRequests,
  getGitHubRepositories,
  type GitHubPullRequest,
} from '@/lib/githubApi';
import {
  getReviewAnalytics,
  listReviews,
  type ReviewAnalyticsResponse,
  type ReviewRecord,
} from '@/lib/reviewApi';
import type { Repository } from '@/types/repository';

type RepositoryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; repositories: Repository[]; hasInstallation: boolean };

function formatDuration(seconds: number): string {
  if (seconds <= 0) return '—';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  return `${(seconds / 3600).toFixed(1)}h`;
}

export default function OverviewDashboard() {
  const [repositoryState, setRepositoryState] = useState<RepositoryState>({ status: 'loading' });
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [pullRequests, setPullRequests] = useState<GitHubPullRequest[]>([]);
  const [analytics, setAnalytics] = useState<ReviewAnalyticsResponse | null>(null);

  useEffect(() => {
    let active = true;
    getGitHubRepositories().then(
      ({ repositories, installation_id }) => {
        if (active) {
          setRepositoryState({
            status: 'ready',
            repositories,
            hasInstallation: installation_id !== null,
          });
        }
      },
      (error: unknown) => {
        if (active) {
          setRepositoryState({
            status: 'error',
            message:
              error instanceof Error ? error.message : 'Could not load connected repositories.',
          });
        }
      }
    );
    listReviews().then(
      (items) => {
        if (active) setReviews(items);
      },
      () => {}
    );
    getGitHubPullRequests().then(
      ({ pull_requests }) => {
        if (active) setPullRequests(pull_requests);
      },
      () => {}
    );
    getReviewAnalytics().then(
      (data) => {
        if (active) setAnalytics(data);
      },
      () => {}
    );
    return () => {
      active = false;
    };
  }, []);

  const repositoryCount =
    repositoryState.status === 'ready'
      ? repositoryState.repositories.length.toString()
      : repositoryState.status === 'loading'
        ? '…'
        : '—';

  const summaryCards = [
    {
      label: 'Connected repositories',
      icon: Layers3,
      value: repositoryCount,
      sub:
        repositoryState.status === 'error'
          ? 'Unable to load from GitHub'
          : repositoryState.status === 'ready' && !repositoryState.hasInstallation
            ? 'Install the GitHub App to connect repositories'
            : 'From GitHub installation',
    },
    {
      label: 'Reviews',
      icon: GitPullRequest,
      value: analytics ? analytics.summary.totalReviews.toString() : reviews.length.toString(),
      sub: 'Persisted in CodeSense',
    },
    {
      label: 'Findings',
      icon: ShieldAlert,
      value: analytics ? analytics.summary.totalFindings.toString() : '—',
      sub: 'AI comments recorded',
    },
    {
      label: 'Avg. duration',
      icon: Clock3,
      value: analytics ? formatDuration(analytics.summary.avgDurationSeconds) : '—',
      sub: 'Start to completion',
    },
  ];

  const severityBreakdown = analytics?.severityBreakdown ?? [];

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
              <em className="font-serif text-[1.12em] font-normal italic text-[#9a9a9a]">signal</em>
            </h1>
            <p className="mt-2 text-sm text-[#9a9a9a]">
              Live repository connections, review history, and AI findings from your workspace.
            </p>
          </div>
          <Link
            href="/install"
            className="aw-btn-solid h-10 px-4 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Connect a repository</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </header>

        <section
          aria-label="Workspace statistics"
          className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {summaryCards.map(({ label, icon: Icon, value, sub }) => (
            <article key={label} className="aw-surface p-5 transition-colors hover:border-white/20">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#9a9a9a]">{label}</p>
                  <p className="mt-3 font-mono text-3xl font-normal tabular-nums tracking-[-0.05em] text-white">
                    {value}
                  </p>
                  <p className="mt-1.5 text-[11px] text-white/45">{sub}</p>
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
                <h2 className="text-sm font-medium text-white">Recent reviews</h2>
                <p className="mt-0.5 text-xs text-[#9a9a9a]">
                  Latest runs recorded by the gateway.
                </p>
              </div>
              <Link
                href="/reviews"
                className="text-xs font-medium text-white/75 transition-colors hover:text-white"
              >
                View all →
              </Link>
            </div>
            {reviews.length === 0 ? (
              <div className="flex min-h-[240px] items-center justify-center px-6 text-center">
                <p className="max-w-sm text-xs leading-6 text-[#9a9a9a]">
                  No reviews recorded yet. Open a pull request and click Run review to start.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.07] px-5">
                {reviews.slice(0, 6).map((review) => (
                  <li key={review.id}>
                    <Link
                      href={`/reviews/${encodeURIComponent(review.id)}`}
                      className="flex items-center justify-between gap-3 py-3.5 transition-colors hover:bg-white/[0.02]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-mono text-xs text-white/90">
                          {review.repo_owner}/{review.repo_name}#{review.pr_number}
                        </span>
                        <span className="mt-0.5 block font-mono text-[11px] text-[#9a9a9a]">
                          {review.commit_sha.slice(0, 12)} ·{' '}
                          {new Date(review.created_at).toLocaleString()}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium ${review.status === 'completed' ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300' : review.status === 'failed' ? 'border-rose-400/25 bg-rose-500/10 text-rose-300' : 'border-white/15 text-white/75'}`}
                      >
                        {review.status}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="aw-surface overflow-hidden">
            <div className="flex items-start justify-between border-b border-white/[0.08] px-5 py-4">
              <div>
                <h2 className="text-sm font-medium text-white">Connected repositories</h2>
                <p className="mt-0.5 text-xs text-[#9a9a9a]">
                  Loaded from your GitHub App installation
                </p>
              </div>
              <Link
                href="/repositories"
                className="text-xs font-medium text-white/75 transition-colors hover:text-white"
              >
                Manage →
              </Link>
            </div>
            <div className="divide-y divide-white/[0.07] px-5">
              {repositoryState.status === 'loading' && (
                <p className="py-10 text-center text-xs text-[#9a9a9a]" role="status">
                  Loading repositories…
                </p>
              )}
              {repositoryState.status === 'error' && (
                <div className="py-8 text-center">
                  <p className="text-xs text-rose-200">{repositoryState.message}</p>
                  <Link
                    href="/install"
                    className="mt-3 inline-flex text-xs font-medium text-white/80 hover:text-white"
                  >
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
                  <Link
                    href="/install"
                    className="mt-3 inline-flex text-xs font-medium text-white hover:opacity-80"
                  >
                    {repositoryState.hasInstallation
                      ? 'Select repositories →'
                      : 'Install GitHub App →'}
                  </Link>
                </div>
              )}
              {repositoryState.status === 'ready' &&
                repositoryState.repositories.slice(0, 5).map((repository) => (
                  <a
                    key={repository.id}
                    href={repository.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-3 py-4 transition-colors hover:bg-white/[0.02]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-mono text-xs text-white/90">
                        {repository.owner}/{repository.name}
                      </span>
                      <span className="mt-1 block text-[11px] text-[#9a9a9a]">
                        {repository.defaultBranch} · {repository.visibility}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium ${repository.automatedReviews ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300' : 'border-white/15 text-[#9a9a9a]'}`}
                    >
                      {repository.automatedReviews ? 'Reviews on' : 'Reviews off'}
                    </span>
                  </a>
                ))}
            </div>
          </section>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <section className="aw-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <div>
                <h2 className="text-sm font-medium text-white">Open pull requests</h2>
                <p className="mt-0.5 text-xs text-[#9a9a9a]">
                  Synced from your enabled GitHub repositories.
                </p>
              </div>
              <Link
                href="/pull-requests"
                className="shrink-0 text-xs font-medium text-white/80 hover:text-white"
              >
                View queue →
              </Link>
            </div>
            {pullRequests.length === 0 ? (
              <div className="flex min-h-28 items-center px-5 py-4 text-xs text-[#9a9a9a]">
                No open pull requests found.
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.07] px-5">
                {pullRequests.slice(0, 4).map((pr) => (
                  <li key={pr.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-white">{pr.title}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#9a9a9a]">
                        {pr.repoOwner}/{pr.repoName}#{pr.number} · {pr.author}
                      </p>
                    </div>
                    <Link
                      href="/pull-requests"
                      className="shrink-0 text-xs text-white/70 hover:text-white"
                    >
                      Open →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="aw-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <div>
                <h2 className="text-sm font-medium text-white">AI findings by severity</h2>
                <p className="mt-0.5 text-xs text-[#9a9a9a]">
                  Totals across persisted review comments.
                </p>
              </div>
              <Link
                href="/analytics"
                className="shrink-0 text-xs font-medium text-white/80 hover:text-white"
              >
                Analytics →
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-3 p-5">
              {(severityBreakdown.length
                ? severityBreakdown
                : [
                    { severity: 'error', count: 0 },
                    { severity: 'warning', count: 0 },
                    { severity: 'info', count: 0 },
                  ]
              ).map((item) => (
                <div
                  key={item.severity}
                  className="rounded-xl border border-white/[0.08] bg-[#050505] px-4 py-3"
                >
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9a9a9a]">
                    {item.severity}
                  </p>
                  <p className="mt-1 font-mono text-2xl tabular-nums text-white">{item.count}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
