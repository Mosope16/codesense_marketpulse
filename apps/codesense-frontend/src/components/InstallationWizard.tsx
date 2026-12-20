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
    <div className="min-h-full bg-[#0b0d10] px-5 py-8 text-[#e9edf3] md:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-300/20 bg-indigo-400/10 text-indigo-200">
              <Github className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-indigo-200">GitHub / Repository setup</p>
              <h1 className="mt-1 text-xl font-semibold tracking-[-0.03em]">Add repositories</h1>
            </div>
          </div>
          <Link href="/repositories" className="text-[10px] text-[#8b98a7] transition-colors hover:text-white">
            Exit setup
          </Link>
        </div>

        <ol aria-label="Setup progress" className="mb-6 grid grid-cols-4">
          {steps.map((label, index) => {
            const complete = index < step;
            const current = index === step;
            return (
              <li key={label} aria-current={current ? 'step' : undefined} className="relative flex min-w-0 flex-col items-center gap-2 text-center">
                {index > 0 && <span className={`absolute right-1/2 top-3.5 h-px w-full ${complete ? 'bg-indigo-300/70' : 'bg-[#29313c]'}`} />}
                <span className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border ${complete ? 'border-indigo-300 bg-indigo-300 text-[#11131a]' : current ? 'border-indigo-300/60 bg-[#1d2230] text-indigo-200' : 'border-[#313a46] bg-[#11161d] text-[#677483]'}`}>
                  {complete ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <span className="font-mono text-[9px]">{String(index + 1).padStart(2, '0')}</span>}
                </span>
                <span className={`truncate text-[9px] ${current ? 'text-[#e7ecf3]' : complete ? 'text-[#aeb9c6]' : 'text-[#687585]'}`}>{label}</span>
              </li>
            );
          })}
        </ol>

        <main className="overflow-hidden rounded-2xl border border-[#252d38] bg-[#10141a]">
          {error && <p role="alert" className="border-b border-rose-300/20 bg-rose-400/[0.07] px-5 py-3 text-[10px] text-rose-200">{error}</p>}

          {step === 0 && (
            <section className="grid gap-8 p-6 md:grid-cols-[1.15fr_0.85fr] md:p-9">
              <div className="flex flex-col justify-center">
                <p className="mb-3 font-mono text-[9px] uppercase tracking-[0.18em] text-indigo-200">Connect your source</p>
                <h2 className="max-w-lg text-3xl font-semibold leading-tight tracking-[-0.05em] text-[#f0f3f7]">
                  Bring your GitHub repositories into the review loop.
                </h2>
                <p className="mt-4 max-w-lg text-[11px] leading-5 text-[#8995a3]">
                  Install CodeSense on GitHub, choose which repositories it can access, then authorize your account so we can verify that installation.
                </p>
                <div className="mt-6 flex items-start gap-2.5 rounded-lg border border-[#29323e] bg-[#0c1015] p-3.5">
                  <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-emerald-200" aria-hidden="true" />
                  <p className="text-[9px] leading-4 text-[#8995a3]">
                    Repository access is granted on GitHub. CodeSense verifies the signed-in user before showing installation data.
                  </p>
                </div>
                <button type="button" onClick={startInstallation} disabled={isLoading} className="mt-6 inline-flex h-10 w-fit items-center gap-2 rounded-lg bg-indigo-300 px-4 text-[10px] font-semibold text-[#11131a] transition-colors hover:bg-indigo-200 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">
                  <Github className="h-4 w-4" aria-hidden="true" /> {isLoading ? 'Connecting to GitHub…' : 'Install CodeSense on GitHub'}
                </button>
              </div>
              <div className="rounded-xl border border-[#252d38] bg-[#0c1015] p-5">
                <div className="mb-5">
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#758292]">Installation path</p>
                  <p className="mt-1 text-[12px] font-medium text-[#dce2e9]">GitHub → CodeSense</p>
                </div>
                <div className="space-y-3">
                  {[
                    ['01', 'Install the GitHub App', 'Pick the repositories on GitHub'],
                    ['02', 'Verify your account', 'Authorize the installation securely'],
                    ['03', 'Enable reviews', 'Choose repositories for automated reviews'],
                  ].map(([number, title, description]) => (
                    <div key={number} className="flex gap-3 rounded-lg border border-[#222a34] bg-[#11161d] p-3">
                      <span className="font-mono text-[9px] text-indigo-200">{number}</span>
                      <div><p className="text-[10px] font-medium text-[#d9e0e8]">{title}</p><p className="mt-1 text-[9px] text-[#778493]">{description}</p></div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="p-5 md:p-7">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-indigo-200">Step 02 / Repository access</p>
                  <h2 className="mt-2 text-lg font-semibold tracking-[-0.03em]">Choose repositories</h2>
                  <p className="mt-1 text-[10px] text-[#8290a0]">These are the repositories granted to the GitHub App installation.</p>
                </div>
                <label className="flex w-full max-w-[230px] items-center gap-2 rounded-lg border border-[#29323e] bg-[#0c1015] px-3 py-2">
                  <Search className="h-3.5 w-3.5 text-[#768393]" aria-hidden="true" />
                  <span className="sr-only">Search accessible repositories</span>
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter repositories" className="min-w-0 flex-1 bg-transparent text-[10px] outline-none placeholder:text-[#687585]" />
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
                      className={`flex w-full items-center gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${selected ? 'border-indigo-300/35 bg-indigo-300/[0.06]' : 'border-[#252d38] bg-[#0c1015] hover:border-[#394453]'}`}
                    >
                      <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${selected ? 'border-indigo-300 bg-indigo-300 text-[#11131a]' : 'border-[#46515f] text-transparent'}`}>
                        {selected ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[10px] font-medium text-[#e0e6ee]">{repo.owner}/{repo.name}</p>
                        <p className="mt-1 truncate text-[9px] text-[#788595]">{repo.description ?? 'No repository description'}</p>
                      </div>
                      <span className="hidden text-[8px] text-[#758292] sm:inline">{repo.visibility} · {repo.defaultBranch}</span>
                    </button>
                  );
                }) : (
                  <div className="rounded-lg border border-dashed border-[#313b48] px-4 py-10 text-center">
                    <Github className="mx-auto h-5 w-5 text-[#8390a0]" aria-hidden="true" />
                    <p className="mt-3 text-[10px] font-medium text-[#dce2e9]">No repositories are available to this installation.</p>
                    <p className="mt-1 text-[9px] text-[#788595]">Use GitHub’s repository selector to grant CodeSense access, then return here.</p>
                  </div>
                )}
              </div>
              <p className="mt-3 text-right font-mono text-[9px] text-[#7d8998]" aria-live="polite">{selectedIds.length} selected</p>
            </section>
          )}

          {step === 2 && (
            <section className="p-5 md:p-7">
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-indigo-200">Step 03 / Review defaults</p>
              <h2 className="mt-2 text-lg font-semibold tracking-[-0.03em]">Set the review behavior</h2>
              <p className="mt-1 text-[10px] text-[#8290a0]">You can adjust this later from Repositories.</p>

              <div className="mt-5 rounded-xl border border-[#252d38] bg-[#0c1015] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-300/15 bg-indigo-300/[0.06] text-indigo-200">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-medium text-[#dce2e9]">Automated reviews</p>
                    <p className="mt-1 text-[9px] leading-4 text-[#7f8b9a]">Send pull request events from selected repositories to the CodeSense review worker.</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Automated reviews"
                    aria-checked={automatedReviews}
                    onClick={() => setAutomatedReviews((current) => !current)}
                    className={`relative h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${automatedReviews ? 'bg-indigo-400' : 'bg-[#394350]'}`}
                  >
                    <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${automatedReviews ? 'translate-x-4' : 'translate-x-0.5'}`} />
                  </button>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#252d38] bg-[#0c1015] p-4">
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#788595]">Repositories enabled for review</p>
                {automatedReviews && selectedRepositories.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {selectedRepositories.map((repo) => <li key={repo.id} className="flex items-center gap-2 text-[10px] text-[#cbd4df]"><Check className="h-3 w-3 text-emerald-200" aria-hidden="true" />{repo.owner}/{repo.name}</li>)}
                  </ul>
                ) : <p className="mt-3 text-[9px] text-[#788595]">{automatedReviews ? 'No repositories selected.' : 'Automated reviews will be disabled.'}</p>}
              </div>
              <p className="mt-4 flex items-center gap-1.5 text-[9px] text-[#768393]"><LockKeyhole className="h-3 w-3" aria-hidden="true" /> GitHub user tokens stay on the API gateway.</p>
            </section>
          )}

          {step === 3 && (
            <section className="px-6 py-12 text-center md:px-10">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-300/20 bg-emerald-300/[0.08] text-emerald-200">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-5 font-mono text-[9px] uppercase tracking-[0.16em] text-emerald-200">GitHub App connected</p>
              <h2 className="mt-2 text-xl font-semibold tracking-[-0.04em]">Your repositories are ready for review.</h2>
              <p className="mx-auto mt-2 max-w-md text-[10px] leading-5 text-[#8290a0]">
                {automatedReviews ? `${selectedRepositories.length} ${selectedRepositories.length === 1 ? 'repository is' : 'repositories are'} enabled for automated review.` : 'Automated reviews are disabled. You can enable them any time from Repositories.'}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Link href="/repositories" className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-300 px-4 text-[10px] font-semibold text-[#11131a] transition-colors hover:bg-indigo-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">
                  View repositories <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <button type="button" onClick={startInstallation} disabled={isLoading} className="h-9 rounded-lg border border-[#303a47] bg-[#141920] px-4 text-[10px] text-[#b3becb] transition-colors hover:bg-[#1b212a] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
                  Add another installation
                </button>
              </div>
            </section>
          )}

          {step > 0 && step < 3 && (
            <footer className="flex items-center justify-between gap-3 border-t border-[#252d38] bg-[#0e1217] px-5 py-4 md:px-7">
              <button type="button" onClick={() => setStep((current) => current - 1)} className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-[10px] text-[#9ba7b5] transition-colors hover:bg-[#1a2028] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back
              </button>
              {step === 2 ? (
                <button type="button" onClick={completeInstallation} disabled={isLoading || (automatedReviews && selectedIds.length === 0)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-300 px-4 text-[10px] font-semibold text-[#11131a] transition-colors hover:bg-indigo-200 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">
                  {isLoading ? 'Saving…' : 'Save review setup'} <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button type="button" onClick={() => setStep((current) => current + 1)} disabled={repositories.length === 0 || selectedIds.length === 0} className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-300 px-4 text-[10px] font-semibold text-[#11131a] transition-colors hover:bg-indigo-200 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">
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
