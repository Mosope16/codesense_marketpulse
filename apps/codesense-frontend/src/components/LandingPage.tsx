'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Github,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { beginGitHubSignIn } from '@/lib/githubApi';
import HeroSection from '@/components/landing/HeroSection';
import InteractiveDemo from '@/components/landing/InteractiveDemo';
import PipelineSection from '@/components/landing/PipelineSection';
import {
  FEATURE_HIGHLIGHTS,
  HOW_IT_WORKS_STEPS,
  LANGUAGE_PILLS,
  PRIVACY_STEPS,
} from '@/components/landing/landingData';

type AuthIntent = 'signin' | 'signup';

function highlightIcon(index: number) {
  if (index === 0) return Sparkles;
  if (index === 1) return Zap;
  return SlidersHorizontal;
}

export default function LandingPage() {
  const [pendingIntent, setPendingIntent] = useState<AuthIntent | null>(null);
  const [error, setError] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('auth_error') === 'authorization_denied') {
      setError(
        'GitHub sign-in was cancelled. You can try again whenever you are ready.',
      );
      window.history.replaceState({}, '', '/');
    }
  }, []);

  const startSignIn = async (intent: AuthIntent) => {
    setError('');
    setPendingIntent(intent);
    try {
      const authorizationUrl = await beginGitHubSignIn(intent);
      window.location.assign(authorizationUrl);
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : 'Could not start GitHub sign-in.';
      setError(message);
      setPendingIntent(null);
      toast({
        title: 'Sign-in failed',
        description: message,
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-black text-white">
      {/* Subtle film grain overlay (unifies video and UI) */}
      <div
        className="aw-grain pointer-events-none fixed inset-0 z-[100]"
        aria-hidden="true"
      />

      {/* Sticky liquid-metal navigation bar */}
      <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-black/70 backdrop-blur-xl">
        <div className="mx-auto grid h-16 max-w-[1200px] grid-cols-[1fr_auto] items-center gap-4 px-5 sm:px-8 md:grid-cols-[1fr_auto_1fr]">
          <Link
            href="#top"
            className="inline-flex items-center gap-2.5 justify-self-start rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            aria-label="CodeSense home"
          >
            <svg
              className="h-5 w-5 text-white"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <g transform="rotate(-30 12 12)">
                <circle cx="7.3" cy="3.2" r="1.45" />
                <rect x="5.5" y="4.7" width="3.6" height="14.6" rx="1.8" />
                <rect x="14.9" y="4.7" width="3.6" height="14.6" rx="1.8" />
                <circle cx="16.7" cy="20.8" r="1.45" />
              </g>
            </svg>
            <span className="text-[15.5px] font-semibold tracking-[-0.03em] text-white">
              CodeSense<span className="font-normal text-[#9a9a9a]">.ai</span>
            </span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-2 justify-self-center md:flex">
            <a href="#demo" className="aw-nav-pill">
              Demo
            </a>
            <a href="#how-it-works" className="aw-nav-pill">
              How it works
            </a>
            <a href="#privacy" className="aw-nav-pill">
              Privacy
            </a>
          </nav>

          <div className="flex items-center gap-2 justify-self-end">
            <button
              type="button"
              onClick={() => startSignIn('signin')}
              disabled={pendingIntent !== null}
              className="aw-btn-ghost h-9 px-3.5 text-[13px] disabled:opacity-60"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => startSignIn('signup')}
              disabled={pendingIntent !== null}
              className="aw-btn-solid h-9 px-3.5 text-[13px] disabled:cursor-wait disabled:opacity-60"
            >
              <span>
                {pendingIntent === 'signup' ? 'Connecting…' : 'Get started'}
              </span>
              {pendingIntent !== 'signup' && (
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        <HeroSection
          pendingIntent={pendingIntent}
          error={error}
          onStartSignIn={startSignIn}
        />

        <InteractiveDemo onTryNow={() => startSignIn('signup')} />

        {/* How it works */}
        <section
          id="how-it-works"
          className="relative z-10 border-t border-white/[0.08] bg-black py-20 lg:py-28"
        >
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9a9a9a]">
                [ 02 ] How It Works
              </p>
              <h2 className="mt-4 text-[clamp(2rem,4vw,3rem)] font-medium leading-[1.08] tracking-[-0.035em] text-white">
                Three deliberate{' '}
                <em className="font-serif text-[1.12em] font-normal italic text-[#9a9a9a]">
                  steps
                </em>
              </h2>
              <p className="mt-3 text-[15px] leading-6 text-[#9a9a9a]">
                Go from GitHub sign-in to automated pull request reviews without over-permissioning your account.
              </p>
            </div>

            <div className="mt-14 grid gap-8 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <div
                  key={step.number}
                  className="aw-surface p-6 text-left transition-colors hover:border-white/25"
                >
                  <span className="font-mono text-[11px] tracking-[0.18em] text-[#9a9a9a]">
                    {step.number} ——
                  </span>
                  <h3 className="mt-5 text-lg font-medium tracking-[-0.02em] text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-6 text-[#9a9a9a]">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>

            {/* Quiet supported languages strip */}
            <div className="mt-12 flex flex-wrap items-center justify-center gap-2 border-t border-white/[0.08] pt-8">
              <span className="mr-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9a9a9a]">
                Works across
              </span>
              {LANGUAGE_PILLS.map((language) => (
                <span
                  key={language}
                  className="rounded-full border border-white/[0.12] bg-white/[0.03] px-3 py-1 font-mono text-[11px] text-white/75"
                >
                  {language}
                </span>
              ))}
            </div>
          </div>
        </section>

        <PipelineSection onStartSignIn={() => startSignIn('signup')} />

        {/* Feature highlights */}
        <section className="relative z-10 border-t border-white/[0.08] bg-black py-20 lg:py-24">
          <div className="mx-auto grid max-w-[1200px] gap-5 px-5 sm:px-8 md:grid-cols-3">
            {FEATURE_HIGHLIGHTS.map((feature, index) => {
              const Icon = highlightIcon(index);
              return (
                <article
                  key={feature.title}
                  className="aw-surface p-6 transition-colors hover:border-white/25"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-base font-medium tracking-[-0.02em] text-white">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[#9a9a9a]">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Privacy & Trust */}
        <section id="privacy" className="relative z-10 bg-black pb-20 lg:pb-24">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
            <div className="aw-surface p-7 sm:p-10">
              <div className="grid gap-8 md:grid-cols-[0.85fr_1.15fr] md:items-center">
                <div>
                  <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#9a9a9a]">
                    <ShieldCheck className="h-4 w-4 text-white/80" aria-hidden="true" />
                    Privacy, by design
                  </p>
                  <h2 className="mt-3 text-2xl font-medium tracking-[-0.03em] text-white sm:text-3xl">
                    Access is explicit,{' '}
                    <em className="font-serif text-[1.12em] font-normal italic text-[#9a9a9a]">
                      not assumed.
                    </em>
                  </h2>
                  <p className="mt-2.5 max-w-md text-sm leading-6 text-[#9a9a9a]">
                    Authentication and repository access are strictly separate. Sign in and prepare your workspace before connecting any code.
                  </p>
                </div>

                <ul className="space-y-3">
                  {PRIVACY_STEPS.map((step) => (
                    <li
                      key={step}
                      className="flex items-start gap-2.5 text-sm leading-6 text-white/85"
                    >
                      <Check
                        className="mt-1 h-4 w-4 shrink-0 text-white/70"
                        aria-hidden="true"
                      />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Monochrome closing CTA card with subtle top radial light */}
        <section className="relative z-10 bg-black pb-20 lg:pb-28">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
            <div className="relative overflow-hidden rounded-2xl border border-white/[0.14] bg-[#080808] px-6 py-16 text-center sm:px-10">
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(600px_circle_at_50%_0%,rgba(255,255,255,0.14),transparent_70%)]"
                aria-hidden="true"
              />
              <div className="relative z-10">
                <h2 className="text-[clamp(2rem,4vw,3rem)] font-medium leading-[1.08] tracking-[-0.035em] text-white">
                  Start reviewing pull requests{' '}
                  <em className="font-serif text-[1.12em] font-normal italic text-[#9a9a9a]">
                    with clarity.
                  </em>
                </h2>
                <p className="mx-auto mt-3 max-w-xl text-[15px] leading-6 text-[#9a9a9a]">
                  Connect your GitHub account with identity-only sign-in and choose which repositories to protect when you’re ready.
                </p>

                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => startSignIn('signup')}
                    disabled={pendingIntent !== null}
                    className="aw-btn-solid h-11 px-6 text-[13.5px] disabled:cursor-wait disabled:opacity-70"
                  >
                    <Github className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {pendingIntent === 'signup'
                        ? 'Connecting to GitHub…'
                        : 'Create account with GitHub'}
                    </span>
                    {pendingIntent !== 'signup' && (
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>

                  <Link
                    href="/reviews"
                    className="aw-btn-ghost h-11 px-6 text-[13.5px]"
                  >
                    Browse Reviews
                  </Link>
                </div>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#9a9a9a]">
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-white/70" aria-hidden="true" />
                    Identity-only sign-in
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-white/70" aria-hidden="true" />
                    Explicit repo selection
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-white/70" aria-hidden="true" />
                    Revoke anytime
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Single-row footer */}
      <footer className="relative z-10 border-t border-white/[0.08] bg-black">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-5 py-7 text-xs text-[#9a9a9a] sm:flex-row sm:px-8">
          <p>© {new Date().getFullYear()} CodeSense.ai — AI code review for GitHub pull requests.</p>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#demo" className="transition-colors hover:text-white">
              Demo
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-white">
              How it works
            </a>
            <a href="#privacy" className="transition-colors hover:text-white">
              Privacy
            </a>
            <Link href="/reviews" className="transition-colors hover:text-white">
              Reviews
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
