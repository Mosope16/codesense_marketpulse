'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExternalLink, GitPullRequest, RefreshCw, Sparkles } from 'lucide-react';
import { Card, CardContent, CardFooter, CardHeader } from '@portfolio/ui/components/card';
import { getGitHubPullRequests, type GitHubPullRequest } from '@/lib/githubApi';
import { triggerReview } from '@/lib/reviewApi';

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'disconnected' }
  | { status: 'ready'; installationId: number; pullRequests: GitHubPullRequest[] };

export default function PullRequestTable() {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [runningKey, setRunningKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    setActionError(null);
    try {
      const data = await getGitHubPullRequests();
      if (data.installation_id === null) {
        setState({ status: 'disconnected' });
        return;
      }
      setState({
        status: 'ready',
        installationId: data.installation_id,
        pullRequests: data.pull_requests,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Could not load pull requests.';
      setState({ status: 'error', message });
    }
  }, []);

  const handleRunReview = useCallback(
    async (pr: GitHubPullRequest, installationId: number) => {
      const key = `${pr.repoOwner}/${pr.repoName}#${pr.number}`;
      setRunningKey(key);
      setActionError(null);
      try {
        const review = await triggerReview({
          repo_owner: pr.repoOwner,
          repo_name: pr.repoName,
          pr_number: pr.number,
          commit_sha: pr.headSha,
          installation_id: installationId,
        });
        router.push(`/reviews/${encodeURIComponent(review.id)}`);
      } catch (error: unknown) {
        setActionError(error instanceof Error ? error.message : 'Could not trigger AI review.');
        setRunningKey(null);
      }
    },
    [router]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const count = state.status === 'ready' ? state.pullRequests.length : 0;

  return (
    <Card className="overflow-hidden rounded-2xl border-white/[0.1] bg-[#0a0a0a]">
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium text-white">Open pull requests</h2>
          <p className="mt-1 text-xs text-[#9a9a9a]">
            Synced directly from GitHub for repositories with automated reviews enabled.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void load();
          }}
          className="aw-btn-ghost h-9 shrink-0 px-3 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </button>
      </CardHeader>

      {state.status === 'loading' && (
        <CardContent className="border-y border-white/[0.08] px-6 py-16 text-center text-xs text-[#9a9a9a]">
          Loading pull requests from GitHub…
        </CardContent>
      )}

      {state.status === 'error' && (
        <CardContent className="border-y border-white/[0.08] px-6 py-16 text-center">
          <p className="text-sm font-medium text-white">Could not load pull requests</p>
          <p className="mx-auto mt-2 max-w-lg text-xs text-[#9a9a9a]">{state.message}</p>
        </CardContent>
      )}

      {state.status === 'disconnected' && (
        <CardContent className="border-y border-white/[0.08] px-6 py-16 text-center">
          <p className="text-sm font-medium text-white">Connect your GitHub App</p>
          <p className="mx-auto mt-2 max-w-lg text-xs leading-6 text-[#9a9a9a]">
            Install the CodeSense GitHub App once to view open pull requests across your
            repositories.
          </p>
          <Link href="/install" className="aw-btn-ghost mt-5 h-9 px-4 text-xs">
            Install GitHub App
          </Link>
        </CardContent>
      )}

      {state.status === 'ready' && state.pullRequests.length === 0 && (
        <CardContent className="border-y border-white/[0.08] px-6 py-16 text-center">
          <p className="text-sm font-medium text-white">No open pull requests</p>
          <p className="mx-auto mt-2 max-w-lg text-xs leading-6 text-[#9a9a9a]">
            Open a pull request in any enabled repository and click Refresh to see it here.
          </p>
        </CardContent>
      )}

      {state.status === 'ready' && state.pullRequests.length > 0 && (
        <CardContent className="border-y border-white/[0.08] p-0">
          {actionError && (
            <div
              className="border-b border-rose-500/20 bg-rose-500/10 px-6 py-3 text-xs text-rose-200"
              role="alert"
            >
              {actionError}
            </div>
          )}
          <ul className="divide-y divide-white/[0.06]">
            {state.pullRequests.map((pr) => {
              const key = `${pr.repoOwner}/${pr.repoName}#${pr.number}`;
              const isRunning = runningKey === key;
              return (
                <li
                  key={key}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-white/[0.02]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <GitPullRequest
                        className="h-3.5 w-3.5 shrink-0 text-emerald-300"
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[11px] text-[#9a9a9a]">
                        {pr.repoOwner}/{pr.repoName}#{pr.number}
                      </span>
                      <span className="rounded-full border border-white/15 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-white/80">
                        {pr.draft ? 'Draft' : 'Open'}
                      </span>
                    </div>
                    <p className="mt-1.5 truncate text-sm font-medium text-white">{pr.title}</p>
                    <p className="mt-1 font-mono text-[11px] text-[#9a9a9a]">
                      {pr.author} · {pr.branch} → {pr.baseBranch} · updated{' '}
                      {new Date(pr.updatedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={runningKey !== null}
                      onClick={() => {
                        void handleRunReview(pr, state.installationId);
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/20 bg-white px-3 text-xs font-medium text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      {isRunning ? 'Starting…' : 'Run review'}
                    </button>
                    <a
                      href={pr.url}
                      target="_blank"
                      rel="noreferrer"
                      className="aw-btn-ghost h-8 shrink-0 px-3 text-xs"
                    >
                      Open on GitHub
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      )}

      <CardFooter className="justify-between border-t border-white/[0.08] bg-[#060606] py-3.5 text-xs text-[#9a9a9a]">
        <span>
          {state.status === 'ready'
            ? `${count} open pull request${count === 1 ? '' : 's'}`
            : 'GitHub pull request feed'}
        </span>
        <Link href="/reviews" className="font-medium text-white/80 hover:text-white">
          Review queue →
        </Link>
      </CardFooter>
    </Card>
  );
}
