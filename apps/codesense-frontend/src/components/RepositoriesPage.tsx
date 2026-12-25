'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Boxes, Github, Search, ShieldCheck } from 'lucide-react';
import { RepositoryCard } from './RepositoryCard';
import { getGitHubRepositories, saveGitHubRepositoryReviews } from '@/lib/githubApi';
import type { Repository } from '@/types/repository';

type VisibilityFilter = 'all' | 'private' | 'public';

export default function RepositoriesPage() {
  const [repositories, setRepositories] = useState([] as Repository[]);
  const [search, setSearch] = useState('');
  const [visibility, setVisibility] = useState<VisibilityFilter>('all');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [updatingRepositoryId, setUpdatingRepositoryId] = useState('');

  useEffect(() => {
    let active = true;
    getGitHubRepositories()
      .then((result) => {
        if (!active) return;
        setRepositories(result.repositories);
        setIsConnected(result.installation_id !== null);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load repositories from GitHub.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => repositories.filter((repo) => {
    const matchesSearch = `${repo.name} ${repo.owner} ${repo.description ?? ''}`.toLowerCase().includes(search.toLowerCase());
    const matchesVisibility = visibility === 'all' || repo.visibility === visibility;
    return matchesSearch && matchesVisibility;
  }), [repositories, search, visibility]);

  const handleToggleReview = async (enabled: boolean, id: string) => {
    const updatedRepositories = repositories.map((repo) => (
      repo.id === id ? { ...repo, automatedReviews: enabled } : repo
    ));
    setUpdatingRepositoryId(id);
    setError('');
    try {
      await saveGitHubRepositoryReviews(
        updatedRepositories.filter((repo) => repo.automatedReviews).map((repo) => repo.id),
      );
      setRepositories(updatedRepositories);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your repository settings.');
    } finally {
      setUpdatingRepositoryId('');
    }
  };

  return (
    <div className="min-h-full bg-[#0b0d10] px-5 pb-10 pt-7 text-[#e9edf3] md:px-8">
      <div className="mx-auto max-w-[1400px]">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">GitHub / Connected sources</p>
            <h1 className="text-3xl font-semibold tracking-[-0.045em]">Repositories</h1>
            <p className="mt-2 text-[12px] text-[#8692a1]">Choose where CodeSense should review changes automatically.</p>
          </div>
          <Link href="/install" className="inline-flex items-center gap-2 rounded-lg border border-[#343e4b] bg-[#171d25] px-3.5 py-2.5 text-[10px] font-medium text-[#d9e0e9] transition-colors hover:border-indigo-300/40 hover:bg-[#1d2430]">
            <Github className="h-3.5 w-3.5 text-indigo-200" aria-hidden="true" />
            Add repositories
          </Link>
        </header>

        {error && <div role="alert" className="mb-4 rounded-lg border border-rose-300/20 bg-rose-400/[0.07] px-4 py-3 text-[10px] text-rose-200"><p>{error}</p>{!isConnected && <Link href="/install" className="mt-2 inline-block text-rose-100 underline underline-offset-2">Connect GitHub</Link>}</div>}

        <section className="mb-5 grid gap-3 sm:grid-cols-3" aria-label="Repository summary">
          <div className="flex items-center gap-3 rounded-xl border border-[#252d38] bg-[#11161d] px-4 py-3.5">
            <Boxes className="h-4 w-4 text-indigo-200" aria-hidden="true" />
            <div><p className="font-mono text-lg text-[#e8edf3]">{repositories.length.toString().padStart(2, '0')}</p><p className="text-[9px] text-[#778493]">Connected</p></div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-[#252d38] bg-[#11161d] px-4 py-3.5">
            <ShieldCheck className="h-4 w-4 text-emerald-200" aria-hidden="true" />
            <div><p className="font-mono text-lg text-[#e8edf3]">{repositories.filter((repo) => repo.automatedReviews).length.toString().padStart(2, '0')}</p><p className="text-[9px] text-[#778493]">Automated reviews enabled</p></div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-[#252d38] bg-[#11161d] px-4 py-3.5">
            <span className="h-2 w-2 rounded-full bg-amber-200" />
            <div><p className="font-mono text-lg text-[#e8edf3]">{isConnected ? 'Live' : '—'}</p><p className="text-[9px] text-[#778493]">GitHub App connection</p></div>
          </div>
        </section>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-[#252d38] bg-[#10141a] p-1" role="group" aria-label="Filter by repository visibility">
            {(['all', 'private', 'public'] as const).map((filter) => (
              <button
                type="button"
                key={filter}
                onClick={() => setVisibility(filter)}
                aria-pressed={visibility === filter}
                className={`rounded-md px-3 py-1.5 text-[10px] capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${visibility === filter ? 'bg-[#252c38] text-[#e7ecf3]' : 'text-[#8290a0] hover:text-[#d1d9e3]'}`}
              >
                {filter === 'all' ? `All ${repositories.length}` : filter}
              </button>
            ))}
          </div>
          <label className="flex w-full max-w-[280px] items-center gap-2 rounded-lg border border-[#29323e] bg-[#10141a] px-3 py-2">
            <Search className="h-3.5 w-3.5 text-[#768393]" aria-hidden="true" />
            <span className="sr-only">Search repositories</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter repositories" className="min-w-0 flex-1 bg-transparent text-[10px] text-[#dce2e9] outline-none placeholder:text-[#687585]" />
          </label>
        </div>

        {isLoading ? (
          <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3" role="status" aria-label="Loading repositories">
            {[0, 1, 2].map((item) => <div key={item} className="h-44 animate-pulse rounded-xl border border-[#252d38] bg-[#11161d]" />)}
          </div>
        ) : repositories.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#313b48] bg-[#10141a] px-6 py-16 text-center">
            <Github className="mx-auto h-7 w-7 text-[#798696]" aria-hidden="true" />
            <h2 className="mt-4 text-sm font-semibold">{isConnected ? 'No repositories available' : 'Connect a GitHub App installation'}</h2>
            <p className="mx-auto mt-2 max-w-sm text-[11px] leading-5 text-[#8592a0]">{isConnected ? 'Grant CodeSense access to repositories in your GitHub App installation.' : 'Install the CodeSense GitHub App and authorize the GitHub account that owns the installation.'}</p>
            <Link href="/install" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-300 px-4 py-2.5 text-[10px] font-semibold text-[#11131a] hover:bg-indigo-200">
              <Github className="h-3.5 w-3.5" aria-hidden="true" /> Install GitHub App
            </Link>
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {filtered.map((repo) => (
              <RepositoryCard
                key={repo.id}
                repo={repo}
                onToggleReview={(enabled) => handleToggleReview(enabled, repo.id)}
                isUpdating={updatingRepositoryId === repo.id}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#313b48] px-6 py-12 text-center text-[11px] text-[#8592a0]">No repositories match your search.</div>
        )}
      </div>
    </div>
  );
}
