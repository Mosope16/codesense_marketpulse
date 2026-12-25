'use client';

import { useState } from 'react';
import {
  ArrowRight,
  Bug,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  GitPullRequest,
  ShieldAlert,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import {
  DEMO_ITEMS,
  type DemoFinding,
  type DemoItem,
  type DiffLine,
} from '@/components/landing/landingData';

interface InteractiveDemoProps {
  onTryNow: () => void;
}

function demoIcon(id: DemoItem['id']) {
  switch (id) {
    case 'security':
      return ShieldAlert;
    case 'bugs':
      return Bug;
    case 'performance':
      return Zap;
    case 'rules':
      return SlidersHorizontal;
    case 'summary':
      return GitPullRequest;
    default:
      return FileCode2;
  }
}

function diffLineClasses(kind: DiffLine['kind']) {
  switch (kind) {
    case 'flag-high':
    case 'removed':
      return 'border-l-2 border-rose-500 bg-rose-500/12 text-rose-200';
    case 'flag-medium':
      return 'border-l-2 border-amber-400 bg-amber-500/10 text-amber-100';
    case 'added':
      return 'border-l-2 border-emerald-500 bg-emerald-500/10 text-emerald-200';
    default:
      return 'border-l-2 border-transparent text-white/75';
  }
}

function severityClasses(severity: DemoFinding['severity']) {
  switch (severity) {
    case 'CRITICAL':
      return 'border-rose-400/35 bg-rose-500/15 text-rose-300';
    case 'HIGH':
      return 'border-rose-400/25 bg-rose-500/10 text-rose-200';
    case 'MEDIUM':
      return 'border-amber-400/30 bg-amber-500/10 text-amber-200';
    case 'LOW':
      return 'border-white/20 bg-white/10 text-white/80';
  }
}

export default function InteractiveDemo({ onTryNow }: InteractiveDemoProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  const active = DEMO_ITEMS[activeIndex];
  const ActiveIcon = demoIcon(active.id);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + DEMO_ITEMS.length) % DEMO_ITEMS.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % DEMO_ITEMS.length);
  };

  return (
    <section
      id="demo"
      className="relative z-10 border-t border-white/[0.08] bg-black py-20 lg:py-28"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9a9a9a]">
            [ 01 ] Live Example Previews
          </p>
          <h2 className="mt-4 text-[clamp(2rem,4vw,3rem)] font-medium leading-[1.08] tracking-[-0.035em] text-white">
            See it in{' '}
            <em className="font-serif text-[1.12em] font-normal italic text-[#9a9a9a]">
              action
            </em>
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-6 text-[#9a9a9a]">
            Real examples of what CodeSense flags inside pull request diffs—with clear context and suggested fixes.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-[0.4fr_0.6fr] lg:items-start">
          {/* Left: Interactive tab list */}
          <div className="min-w-0">
            <div className="space-y-2" role="tablist" aria-label="CodeSense review examples">
              {DEMO_ITEMS.map((item, index) => {
                const isSelected = index === activeIndex;
                const Icon = demoIcon(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveIndex(index)}
                    className={`flex w-full items-center gap-3.5 rounded-xl border px-4 py-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                      isSelected
                        ? 'border-white/25 bg-white/[0.06]'
                        : 'border-white/[0.08] bg-[#080808] hover:border-white/[0.16] hover:bg-white/[0.03]'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        isSelected
                          ? 'border-white/25 bg-white text-black'
                          : 'border-white/10 bg-white/[0.04] text-white/60'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-sm font-medium ${
                          isSelected ? 'text-white' : 'text-white/80'
                        }`}
                      >
                        {item.label}
                      </span>
                      <span className="block truncate text-xs text-[#9a9a9a]">
                        {item.sublabel}
                      </span>
                    </span>
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full transition-opacity ${
                        isSelected ? 'bg-white opacity-100' : 'opacity-0'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex gap-1.5" aria-hidden="true">
              {DEMO_ITEMS.map((item, index) => (
                <span
                  key={item.id}
                  className={`h-0.5 flex-1 rounded-full transition-colors ${
                    index === activeIndex ? 'bg-white' : 'bg-white/12'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Right: Code preview + finding card */}
          <div className="min-w-0">
            <div className="aw-surface overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.09] bg-[#0d0d0d] px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white">
                    <ActiveIcon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {active.title}
                    </p>
                    <p className="truncate font-mono text-[11px] text-[#9a9a9a]">
                      {active.fileName}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous example"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-white/[0.04] text-white/70 transition-colors hover:border-white/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next example"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-white/[0.04] text-white/70 transition-colors hover:border-white/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div
                key={active.id}
                className="landing-fade-in overflow-x-auto bg-[#050505] py-3.5 font-mono text-[12px] leading-6"
              >
                {active.lines.map((line, index) => (
                  <div
                    key={`${active.id}-${index}`}
                    className={`flex gap-4 px-4 ${diffLineClasses(line.kind)}`}
                  >
                    <span className="w-6 shrink-0 select-none text-right text-white/35">
                      {line.lineNumber}
                    </span>
                    <code className="whitespace-pre">{line.code}</code>
                  </div>
                ))}
              </div>

              <div className="space-y-3 border-t border-white/[0.09] p-5">
                {active.findings.map((finding) => (
                  <div
                    key={`${active.id}-${finding.location}`}
                    className="rounded-lg border border-white/[0.1] bg-[#0f0f0f] p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide ${severityClasses(
                          finding.severity,
                        )}`}
                      >
                        {finding.severity}
                      </span>
                      <span className="text-sm font-medium text-white">
                        {finding.title}
                      </span>
                    </div>
                    <p className="mt-1.5 font-mono text-[11px] text-[#9a9a9a]">
                      {finding.location}
                    </p>
                    <p className="mt-2 text-xs leading-5 text-white/75">
                      {finding.explanation}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.09] bg-[#0d0d0d] px-5 py-3">
                <p className="font-mono text-[11px] text-[#9a9a9a]">
                  {active.findings.length}{' '}
                  {active.findings.length === 1 ? 'finding' : 'findings'} · fix suggestion included
                </p>
                <button
                  type="button"
                  onClick={onTryNow}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-white transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  Try on your GitHub PRs
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <p className="mt-3 text-center text-xs text-[#9a9a9a]">
              {active.caption}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
