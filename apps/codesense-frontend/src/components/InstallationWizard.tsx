'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Github,
  LockKeyhole,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  beginGitHubAuthorization,
  beginGitHubInstallation,
  getGitHubRepositories,
  saveGitHubRepositoryReviews,
} from '@/lib/githubApi';
import type { Repository } from '@/types/repository';

const steps = ['Connect GitHub', 'Choose repositories', 'Review settings', 'Complete'];

export default function InstallationWizard() {
  const [step, setStep] = useState(0);
  const [repositories, setRepositories] = useState([] as Repository[]);
  const [installationId, setInstallationId] = useState(null as number | null);
  const [selectedIds, setSelectedIds] = useState([] as string[]);
  const [query, setQuery] = useState('');
  const [automatedReviews, setAutomatedReviews] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const processedCallback = useRef(false);

  useEffect(() => {
    if (processedCallback.current) return;
    const params = new URLSearchParams(window.location.search);
    const githubError = params.get('github_error');
    const installationIdFromGitHub = params.get('installation_id');
    const connected = params.get('github') === 'connected';

    if (githubError) {
      processedCallback.current = true;
      setError(githubError === 'authorization_denied'
        ? 'GitHub authorization was cancelled. Start again when you are ready.'
        : 'GitHub could not complete the installation. Please try again.');
      return;
    }

    if (installationIdFromGitHub) {
      processedCallback.current = true;
      const id = Number(installationIdFromGitHub);
      if (!Number.isSafeInteger(id) || id <= 0) {
        setError('GitHub returned an invalid installation ID.');
        return;
      }

      setIsLoading(true);
      beginGitHubAuthorization(id)
        .then((authorizationUrl) => window.location.assign(authorizationUrl))
        .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not verify the GitHub installation.'))
        .finally(() => setIsLoading(false));
      return;
    }

    if (connected) {
      processedCallback.current = true;
      setIsLoading(true);
      getGitHubRepositories()
        .then((result) => {
          setInstallationId(result.installation_id);
          setRepositories(result.repositories);
          setSelectedIds(result.repositories.filter((repository) => repository.automatedReviews).map((repository) => repository.id));
          setStep(1);
          window.history.replaceState({}, '', '/install');
        })
        .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not load repositories from GitHub.'))
        .finally(() => setIsLoading(false));
    }
  }, []);

  const availableRepositories = useMemo(
    () => repositories.filter((repository) => (
      `${repository.owner}/${repository.name}`.toLowerCase().includes(query.toLowerCase())
    )),
    [repositories, query],
  );
  const selectedRepositories = repositories.filter((repository) => selectedIds.includes(repository.id));

  const startInstallation = async () => {
    setError('');
    setIsLoading(true);
    try {
      const installationUrl = await beginGitHubInstallation();
      window.location.assign(installationUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start GitHub installation.');
      setIsLoading(false);
    }
  };

  const toggleRepository = (id: string) => {
    setSelectedIds((current) => (
      current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id]
    ));
  };

  const completeInstallation = async () => {
    setError('');
    setIsLoading(true);
    try {
      await saveGitHubRepositoryReviews(automatedReviews ? selectedIds : []);
      setStep(3);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your repository settings.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-full bg-black px-5 py-8 text-white md:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] text-white">
              <Github className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9a9a9a]">GitHub / Repository setup</p>
              <h1 className="mt-1 text-2xl font-medium tracking-[-0.03em] text-white">Add repositories</h1>
            </div>
          </div>
          <Link href="/repositories" className="text-xs text-[#9a9a9a] transition-colors hover:text-white">
            Exit setup
          </Link>
        </div>

        <ol aria-label="Setup progress" className="mb-7 grid grid-cols-4">
          {steps.map((label, index) => {
            const complete = index < step;
            const current = index === step;
            return (
              <li key={label} aria-current={current ? 'step' : undefined} className="relative flex min-w-0 flex-col items-center gap-2 text-center">
                {index > 0 && <span className={`absolute right-1/2 top-3.5 h-px w-full ${complete ? 'bg-white/60' : 'bg-white/15'}`} />}
                <span className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border ${complete ? 'border-white bg-white text-black' : current ? 'border-white/70 bg-white/10 text-white' : 'border-white/20 bg-[#0a0a0a] text-white/40'}`}>
                  {complete ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <span className="font-mono text-[10px]">{String(index + 1).padStart(2, '0')}</span>}
                </span>
                <span className={`truncate text-[10.5px] ${current ? 'text-white' : complete ? 'text-white/75' : 'text-white/40'}`}>{label}</span>
              </li>
            );
          })}
        </ol>

        <main className="aw-surface overflow-hidden">
          {error && <p role="alert" className="border-b border-rose-400/25 bg-rose-500/10 px-5 py-3 text-xs text-rose-200">{error}</p>}

          {step === 0 && (
            <section className="grid gap-8 p-6 md:grid-cols-[1.15fr_0.85fr] md:p-9">
              <div className="flex flex-col justify-center">
                <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9a9a9a]">Connect your source</p>
                <h2 className="max-w-lg text-3xl font-medium leading-[1.1] tracking-[-0.04em] text-white">
                  Bring your GitHub repositories into the{' '}
                  <em className="font-serif text-[1.12em] font-normal italic text-[#9a9a9a]">review loop.</em>
                </h2>
                <p className="mt-4 max-w-lg text-sm leading-6 text-[#9a9a9a]">
                  Install CodeSense on GitHub, choose which repositories it can access, then authorize your account so we can verify that installation.
                </p>
                <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-white/[0.1] bg-[#050505] p-4">
                  <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                  <p className="text-xs leading-5 text-[#9a9a9a]">
                    Repository access is granted on GitHub. CodeSense verifies the signed-in user before showing installation data.
                  </p>
                </div>
                <button type="button" onClick={startInstallation} disabled={isLoading} className="aw-btn-solid mt-6 h-11 w-fit px-5 text-xs disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
                  <Github className="h-4 w-4" aria-hidden="true" /> {isLoading ? 'Connecting to GitHub…' : 'Install CodeSense on GitHub'}
                </button>
              </div>
              <div className="rounded-xl border border-white/[0.1] bg-[#050505] p-5">
                <div className="mb-5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">Installation path</p>
                  <p className="mt-1 text-sm font-medium text-white">GitHub → CodeSense</p>
                </div>
                <div className="space-y-3">
                  {[
                    ['01', 'Install the GitHub App', 'Pick the repositories on GitHub'],
                    ['02', 'Verify your account', 'Authorize the installation securely'],
                    ['03', 'Enable reviews', 'Choose repositories for automated reviews'],
                  ].map(([number, title, description]) => (
                    <div key={number} className="flex gap-3 rounded-lg border border-white/[0.08] bg-[#0c0c0c] p-3.5">
                      <span className="font-mono text-[10px] text-[#9a9a9a]">{number}</span>
                      <div>
                        <p className="text-xs font-medium text-white">{title}</p>
                        <p className="mt-0.5 text-[11px] text-[#9a9a9a]">{description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="p-6 md:p-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9a9a9a]">Step 02 / Repository access</p>
                  <h2 className="mt-2 text-xl font-medium tracking-[-0.03em] text-white">Choose repositories</h2>
                  <p className="mt-1 text-xs text-[#9a9a9a]">These are the repositories granted to the GitHub App installation.</p>
                </div>
                <label className="flex w-full max-w-[240px] items-center gap-2 rounded-lg border border-white/[0.12] bg-[#050505] px-3 py-2 focus-within:border-white/35">
                  <Search className="h-3.5 w-3.5 text-white/45" aria-hidden="true" />
                  <span className="sr-only">Search accessible repositories</span>
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter repositories" className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-white/35" />
                </label>
              </div>

              <div className="mt-5 space-y-2">
                {repositories.length > 0 ? availableRepositories.map((repo) => {
                  const selected = selectedIds.includes(repo.id);
                  return (
                    <button
                      type="button"
                      key={repo.id}
                      aria-pressed={selected}
                      onClick={() => toggleRepository(repo.id)}
                      className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${selected ? 'border-white/35 bg-white/[0.06]' : 'border-white/[0.08] bg-[#050505] hover:border-white/20'}`}
                    >
                      <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${selected ? 'border-white bg-white text-black' : 'border-white/30 text-transparent'}`}>
                        {selected ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-xs font-medium text-white">{repo.owner}/{repo.name}</p>
                        <p className="mt-0.5 truncate text-[11px] text-[#9a9a9a]">{repo.description ?? 'No repository description'}</p>
                      </div>
                      <span className="hidden font-mono text-[10px] text-white/45 sm:inline">{repo.visibility} · {repo.defaultBranch}</span>
                    </button>
                  );
                }) : (
                  <div className="rounded-xl border border-dashed border-white/15 px-4 py-12 text-center">
                    <Github className="mx-auto h-5 w-5 text-white/50" aria-hidden="true" />
                    <p className="mt-3 text-xs font-medium text-white">No repositories are available to this installation.</p>
                    <p className="mt-1 text-[11px] text-[#9a9a9a]">Use GitHub’s repository selector to grant CodeSense access, then return here.</p>
                  </div>
                )}
              </div>
              <p className="mt-3 text-right font-mono text-[10px] text-[#9a9a9a]" aria-live="polite">{selectedIds.length} selected</p>
            </section>
          )}

          {step === 2 && (
            <section className="p-6 md:p-8">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9a9a9a]">Step 03 / Review defaults</p>
              <h2 className="mt-2 text-xl font-medium tracking-[-0.03em] text-white">Set the review behavior</h2>
              <p className="mt-1 text-xs text-[#9a9a9a]">You can adjust this later from Repositories.</p>

              <div className="mt-5 rounded-xl border border-white/[0.1] bg-[#050505] p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-white">Automated reviews</p>
                    <p className="mt-1 text-[11px] leading-5 text-[#9a9a9a]">Send pull request events from selected repositories to the CodeSense review worker.</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Automated reviews"
                    aria-checked={automatedReviews}
                    onClick={() => setAutomatedReviews((current) => !current)}
                    className={`relative h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${automatedReviews ? 'bg-white' : 'bg-white/20'}`}
                  >
                    <span className={`absolute top-0.5 h-4 w-4 rounded-full transition-transform ${automatedReviews ? 'translate-x-4 bg-black' : 'translate-x-0.5 bg-white'}`} />
                  </button>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-white/[0.1] bg-[#050505] p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9a9a9a]">Repositories enabled for review</p>
                {automatedReviews && selectedRepositories.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {selectedRepositories.map((repo) => (
                      <li key={repo.id} className="flex items-center gap-2 font-mono text-xs text-white/90">
                        <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                        {repo.owner}/{repo.name}
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-3 text-xs text-[#9a9a9a]">{automatedReviews ? 'No repositories selected.' : 'Automated reviews will be disabled.'}</p>}
              </div>
              <p className="mt-4 flex items-center gap-1.5 text-[11px] text-[#9a9a9a]"><LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" /> GitHub user tokens stay on the API gateway.</p>
            </section>
          )}

          {step === 3 && (
            <section className="px-6 py-14 text-center md:px-10">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/25 bg-emerald-500/10 text-emerald-300">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-300">GitHub App connected</p>
              <h2 className="mt-2 text-2xl font-medium tracking-[-0.03em] text-white">Your repositories are ready for review.</h2>
              <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-[#9a9a9a]">
                {automatedReviews ? `${selectedRepositories.length} ${selectedRepositories.length === 1 ? 'repository is' : 'repositories are'} enabled for automated review.` : 'Automated reviews are disabled. You can enable them any time from Repositories.'}
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-2.5">
                <Link href="/repositories" className="aw-btn-solid h-10 px-5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
                  View repositories <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <button type="button" onClick={startInstallation} disabled={isLoading} className="aw-btn-ghost h-10 px-5 text-xs disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
                  Add another installation
                </button>
              </div>
            </section>
          )}

          {step > 0 && step < 3 && (
            <footer className="flex items-center justify-between gap-3 border-t border-white/[0.08] bg-[#060606] px-6 py-4 md:px-8">
              <button type="button" onClick={() => setStep((current) => current - 1)} className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs text-[#9a9a9a] transition-colors hover:bg-white/[0.05] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back
              </button>
              {step === 2 ? (
                <button type="button" onClick={completeInstallation} disabled={isLoading || (automatedReviews && selectedIds.length === 0)} className="aw-btn-solid h-9 px-4 text-xs disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
                  {isLoading ? 'Saving…' : 'Save review setup'} <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button type="button" onClick={() => setStep((current) => current + 1)} disabled={repositories.length === 0 || selectedIds.length === 0} className="aw-btn-solid h-9 px-4 text-xs disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
                  Continue <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </footer>
          )}

          {step === 0 && isLoading && <p role="status" className="sr-only">Connecting to GitHub…</p>}
          {installationId && <span className="sr-only">GitHub installation {installationId} verified</span>}
        </main>
      </div>
    </div>
  );
}
