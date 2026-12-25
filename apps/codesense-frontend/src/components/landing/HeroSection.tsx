'use client';

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Github,
  LockKeyhole,
  Radio,
  Sparkles,
  FileDiff,
} from 'lucide-react';
import {
  HERO_BG_VIDEO_URL,
  HERO_FLOATING_SNIPPETS,
  HERO_SLIDES,
  HERO_STATS,
} from '@/components/landing/landingData';

interface HeroSectionProps {
  pendingIntent: 'signin' | 'signup' | null;
  error: string;
  onStartSignIn: (intent: 'signin' | 'signup') => void;
}

const SLIDE_INTERVAL_MS = 5500;

export default function HeroSection({
  pendingIntent,
  error,
  onStartSignIn,
}: HeroSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, SLIDE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [isPaused]);

  const activeSlide = HERO_SLIDES[activeIndex];

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  return (
    <section
      id="top"
      className="relative flex min-h-[calc(100dvh-64px)] flex-col justify-between overflow-x-clip bg-black pb-9 pt-14"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      {/* Full-bleed Circuit Glow background video (from MotionSites media shelf) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[100dvh] overflow-hidden" aria-hidden="true">
        <video
          src={HERO_BG_VIDEO_URL}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onLoadedData={() => setVideoReady(true)}
          className={`h-full w-full object-cover object-center transition-opacity duration-700 ${
            videoReady ? 'opacity-70' : 'opacity-0'
          }`}
        />
        {/* Soft vignette + bottom melt into pure black */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.22)_0%,rgba(0,0,0,0.72)_68%,#000000_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black via-black/80 to-transparent" />

        {/* Subtle drifting code lines */}
        <div className="hidden sm:block">
          {HERO_FLOATING_SNIPPETS.map((snippet) => (
            <span
              key={snippet.text}
              style={{
                top: snippet.top,
                animationDuration: snippet.duration,
                animationDelay: snippet.delay,
              }}
              className={`absolute left-0 select-none whitespace-nowrap font-mono text-[11px] tracking-tight text-white/[0.06] ${
                snippet.direction === 'ltr'
                  ? 'landing-drift-ltr'
                  : 'landing-drift-rtl'
              }`}
            >
              {snippet.text}
            </span>
          ))}
        </div>
      </div>

      {/* Spacer pushes hero copy to lower-center (Agent Wave composition) */}
      <div className="flex-1" />

      {/* Center hero copy */}
      <div className="relative z-10 mx-auto flex w-full max-w-[860px] flex-col items-center px-5 pb-12 text-center sm:px-8 sm:pb-16">
        <p className="aw-badge mb-6">
          <Sparkles
            className="h-3.5 w-3.5 text-white drop-shadow-[0_0_4px_rgba(255,255,255,0.45)]"
            aria-hidden="true"
          />
          <span>AI Code Review for GitHub Pull Requests</span>
        </p>

        <h1
          key={activeSlide.id}
          className="text-[clamp(2.35rem,5.4vw,4.25rem)] font-medium leading-[1.06] tracking-[-0.045em] text-white"
        >
          <span className="aw-mask-line aw-rise-line">
            {activeSlide.headlineTop}
            <em className="aw-rise-em font-serif text-[1.12em] font-normal italic tracking-[-0.03em] text-[#9a9a9a]">
              {activeSlide.headlineItalic}
            </em>
          </span>
          <span
            className="aw-mask-line aw-rise-line"
            style={{ animationDelay: '0.09s' }}
          >
            {activeSlide.headlineBottom}
          </span>
        </h1>

        <p className="mt-5 max-w-[490px] text-[15.5px] leading-[1.58] tracking-[-0.015em] text-[#9a9a9a] sm:text-base">
          CodeSense reviews every pull request for bugs, security risks, and performance issues—then explains exactly what to fix and why.
        </p>

        <div className="mt-7 flex w-full flex-col items-center justify-center gap-2.5 sm:w-auto sm:flex-row">
          <button
            type="button"
            onClick={() => onStartSignIn('signup')}
            disabled={pendingIntent !== null}
            className="aw-btn-solid h-11 w-full px-5 text-[13.5px] sm:w-auto disabled:cursor-wait disabled:opacity-60"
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

          <a
            href="#demo"
            className="aw-btn-ghost h-11 w-full px-5 text-[13.5px] sm:w-auto"
          >
            See it in action
          </a>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-md border border-rose-400/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200"
          >
            {error}
          </p>
        )}

        {/* Quiet slide indicator bar */}
        <div className="mt-9 flex items-center gap-3 rounded-full border border-white/[0.12] bg-black/50 px-3 py-1.5 backdrop-blur-md">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="flex h-6 w-6 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Feature slides">
            {HERO_SLIDES.map((slide, index) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Show ${slide.badge} slide`}
                  onClick={() => setActiveIndex(index)}
                  className={`h-1.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
                    isActive ? 'w-6 bg-white' : 'w-1.5 bg-white/30 hover:bg-white/60'
                  }`}
                />
              );
            })}
          </div>

          <span className="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-white/60 sm:inline">
            {activeSlide.category}
          </span>

          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="flex h-6 w-6 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Bottom 3-stat strip (Agent Wave footer bar) */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1200px] flex-col items-center justify-between gap-4 border-t border-white/[0.08] px-5 pt-6 text-[13px] tracking-[-0.015em] text-[#d8d8d8] sm:flex-row sm:px-8">
        <div className="inline-flex items-center gap-2.5">
          <LockKeyhole className="h-4 w-4 text-white/80" aria-hidden="true" />
          <span>{HERO_STATS[0]}</span>
        </div>
        <div className="inline-flex items-center gap-2.5">
          <FileDiff className="h-4 w-4 text-white/80" aria-hidden="true" />
          <span>{HERO_STATS[1]}</span>
        </div>
        <div className="inline-flex items-center gap-2.5">
          <Radio className="h-4 w-4 text-white/80" aria-hidden="true" />
          <span>{HERO_STATS[2]}</span>
        </div>
      </div>
    </section>
  );
}
