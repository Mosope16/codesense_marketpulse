import Link from 'next/link';
import { ArrowRight, Check, Terminal } from 'lucide-react';
import {
  PIPELINE_CHECKLIST,
  PIPELINE_LOG_LINES,
} from '@/components/landing/landingData';

interface PipelineSectionProps {
  onStartSignIn: () => void;
}

function logLineClass(tone: (typeof PIPELINE_LOG_LINES)[number]['tone']) {
  switch (tone) {
    case 'cmd':
      return 'text-white';
    case 'ok':
      return 'text-emerald-300';
    case 'high':
      return 'text-rose-300';
    case 'medium':
      return 'text-amber-300';
    case 'info':
      return 'text-white/80';
    default:
      return 'text-[#9a9a9a]';
  }
}

export default function PipelineSection({ onStartSignIn }: PipelineSectionProps) {
  return (
    <section className="relative z-10 border-t border-white/[0.08] bg-black py-20 lg:py-28">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-[0.95fr_1.05fr]">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9a9a9a]">
            [ 03 ] Automated PR Pipeline
          </p>

          <h2 className="mt-4 text-[clamp(2rem,3.6vw,2.75rem)] font-medium leading-[1.08] tracking-[-0.035em] text-white">
            Catch risky changes{' '}
            <em className="block font-serif text-[1.12em] font-normal italic text-[#9a9a9a]">
              before they merge.
            </em>
          </h2>

          <p className="mt-4 max-w-lg text-[15px] leading-6 text-[#9a9a9a]">
            As soon as a pull request opens or receives new commits, CodeSense verifies the webhook, analyzes the diff against your rules, and streams results straight to your dashboard.
          </p>

          <ul className="mt-6 space-y-3">
            {PIPELINE_CHECKLIST.map((item) => (
              <li key={item.text} className="flex items-start gap-2.5 text-sm text-white/85">
                <Check className="mt-1 h-4 w-4 shrink-0 text-white/70" aria-hidden="true" />
                <span>{item.text}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStartSignIn}
              className="aw-btn-solid h-11 px-5 text-[13.5px]"
            >
              <span>Connect GitHub</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <Link
              href="/reviews"
              className="text-sm font-medium text-white/75 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              Browse reviews →
            </Link>
          </div>
        </div>

        {/* macOS-style dark event log terminal */}
        <div className="aw-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.09] bg-[#0d0d0d] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-white/20" aria-hidden="true" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/20" aria-hidden="true" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/20" aria-hidden="true" />
            </div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#9a9a9a]">
              <Terminal className="h-3.5 w-3.5 text-white/70" aria-hidden="true" />
              webhook-worker · live
            </p>
            <span className="w-10" aria-hidden="true" />
          </div>

          <div className="space-y-2 bg-[#050505] p-5 font-mono text-[12px] leading-6">
            {PIPELINE_LOG_LINES.map((line, index) => (
              <p key={`${line.text}-${index}`} className={logLineClass(line.tone)}>
                {line.prefix && (
                  <span className="mr-2 rounded border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-medium">
                    {line.prefix}
                  </span>
                )}
                {line.text}
              </p>
            ))}
            <p className="pt-1 text-white/40">
              $ awaiting next pull_request event
              <span
                className="landing-cursor ml-1 inline-block h-3.5 w-2 bg-white align-middle"
                aria-hidden="true"
              />
            </p>
          </div>

          <div className="border-t border-white/[0.09] bg-[#0d0d0d] px-5 py-3 font-mono text-[11px] text-white/75">
            Review complete — 2 findings surfaced with suggested fixes
          </div>
        </div>
      </div>
    </section>
  );
}
