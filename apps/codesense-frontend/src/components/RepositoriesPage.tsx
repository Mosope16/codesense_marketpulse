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
    <div className="min-h-full bg-black px-5 pb-12 pt-8 text-white md:px-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#9a9a9a]">
              [ 02 ] GitHub / Connected sources
            </p>
            <h1 className="text-[clamp(1.9rem,3.4vw,2.6rem)] font-medium leading-[1.08] tracking-[-0.04em] text-white">
              Repositories
            </h1>
            <p className="mt-2 text-sm text-[#9a9a9a]">Choose where CodeSense should review changes automatically.</p>
          </div>
          <Link href="/install" className="aw-btn-solid h-10 px-4 text-xs">
            <Github className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add repositories</span>
          </Link>
        </header>

        {error && (
          <div role="alert" className="mb-5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <p>{error}</p>
            {!isConnected && <Link href="/install" className="mt-2 inline-block text-rose-100 underline underline-offset-2">Connect GitHub</Link>}
          </div>
        )}

        <section className="mb-5 grid gap-3 sm:grid-cols-3" aria-label="Repository summary">
          <div className="aw-surface flex items-center gap-3.5 px-5 py-4">
            <Boxes className="h-4 w-4 text-white/75" aria-hidden="true" />
            <div>
              <p className="font-mono text-2xl text-white tabular-nums">{repositories.length.toString().padStart(2, '0')}</p>
              <p className="text-xs text-[#9a9a9a]">Connected</p>
            </div>
          </div>
          <div className="aw-surface flex items-center gap-3.5 px-5 py-4">
            <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            <div>
              <p className="font-mono text-2xl text-white tabular-nums">{repositories.filter((repo) => repo.automatedReviews).length.toString().padStart(2, '0')}</p>
              <p className="text-xs text-[#9a9a9a]">Automated reviews enabled</p>
            </div>
          </div>
          <div className="aw-surface flex items-center gap-3.5 px-5 py-4">
            <span className={`h-2 w-2 rounded-full ${isConnected ? 'bg-emerald-400' : 'bg-white/30'}`} />
            <div>
              <p className="font-mono text-2xl text-white">{isConnected ? 'Live' : '—'}</p>
              <p className="text-xs text-[#9a9a9a]">GitHub App connection</p>
            </div>
          </div>
        </section>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-white/[0.1] bg-[#0a0a0a] p-1" role="group" aria-label="Filter by repository visibility">
            {(['all', 'private', 'public'] as const).map((filter) => (
              <button
                type="button"
                key={filter}
                onClick={() => setVisibility(filter)}
                aria-pressed={visibility === filter}
                className={`rounded-md px-3 py-1.5 text-xs capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${visibility === filter ? 'bg-white text-black font-medium' : 'text-[#9a9a9a] hover:text-white'}`}
              >
                {filter === 'all' ? `All ${repositories.length}` : filter}
              </button>
            ))}
          </div>
          <label className="flex w-full max-w-[280px] items-center gap-2 rounded-lg border border-white/[0.12] bg-[#0a0a0a] px-3 py-2 focus-within:border-white/35">
            <Search className="h-3.5 w-3.5 text-white/45" aria-hidden="true" />
            <span className="sr-only">Search repositories</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter repositories" className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-white/35" />
          </label>
        </div>

        {isLoading ? (
          <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3" role="status" aria-label="Loading repositories">
            {[0, 1, 2].map((item) => <div key={item} className="aw-surface h-44 animate-pulse" />)}
          </div>
        ) : repositories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#080808] px-6 py-16 text-center">
            <Github className="mx-auto h-7 w-7 text-white/50" aria-hidden="true" />
            <h2 className="mt-4 text-sm font-medium text-white">{isConnected ? 'No repositories available' : 'Connect a GitHub App installation'}</h2>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#9a9a9a]">
              {isConnected ? 'Grant CodeSense access to repositories in your GitHub App installation.' : 'Install the CodeSense GitHub App and authorize the GitHub account that owns the installation.'}
            </p>
            <Link href="/install" className="aw-btn-solid mt-5 h-10 px-4 text-xs">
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
          <div className="rounded-2xl border border-dashed border-white/15 px-6 py-12 text-center text-xs text-[#9a9a9a]">No repositories match your search.</div>
        )}
      </div>
    </div>
  );
}
