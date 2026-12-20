'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bell, Bot, Check, ChevronRight, Github, ShieldCheck, SlidersHorizontal, UserRound } from 'lucide-react';

function PreferenceToggle({
  label,
  description,
  initialValue,
}: {
  label: string;
  description: string;
  initialValue: boolean;
}) {
  const [enabled, setEnabled] = useState(initialValue);

  return (
    <div className="flex items-center justify-between gap-4 border-t border-[#242c36] py-4 first:border-t-0">
      <div>
        <p className="text-[12px] font-medium text-[#dce2e9]">{label}</p>
        <p className="mt-1 text-[10px] leading-4 text-[#7f8b9a]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={label}
        onClick={() => setEnabled((current) => !current)}
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${enabled ? 'bg-indigo-400' : 'bg-[#394350]'}`}
      >
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${enabled ? 'translate-x-4' : 'translate-x-0.5'}`} />
      </button>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <div className="min-h-full bg-[#0b0d10] px-5 py-8 text-[#e9edf3] md:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">Workspace configuration</p>
        <h1 className="text-3xl font-semibold tracking-[-0.045em]">Settings</h1>
        <p className="mt-2 text-sm text-[#8d99a7]">Tune how CodeSense works with your team and your repositories.</p>

        <div className="mt-8 grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="Settings sections" className="space-y-1">
            {[
              { label: 'Account', icon: UserRound, current: true },
              { label: 'GitHub integration', icon: Github, current: false },
              { label: 'Review behavior', icon: Bot, current: false },
              { label: 'Notifications', icon: Bell, current: false },
            ].map(({ label, icon: Icon, current }) => (
              <a key={label} href={`#${label.toLowerCase().replaceAll(' ', '-')}`} className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[11px] transition-colors ${current ? 'bg-[#1b2029] text-[#eef1f6]' : 'text-[#8290a0] hover:bg-[#151a21] hover:text-[#d4dce6]'}`}>
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />{label}
                {current && <ChevronRight className="ml-auto h-3 w-3 text-indigo-200" aria-hidden="true" />}
              </a>
            ))}
          </nav>

          <div className="space-y-4">
            <section id="account" className="rounded-xl border border-[#252d38] bg-[#10141a] p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#303a47] bg-[#171d25]"><UserRound className="h-4 w-4 text-[#a2adba]" aria-hidden="true" /></div>
                <div><h2 className="text-sm font-semibold">Account</h2><p className="mt-1 text-[10px] text-[#7c8998]">Personal profile associated with this workspace.</p></div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <label className="text-[10px] text-[#8592a0]">Full name<input readOnly value="Jordan Davis" className="mt-1.5 block w-full rounded-md border border-[#2b3440] bg-[#0c1015] px-3 py-2 text-[11px] text-[#dce2e9] outline-none" /></label>
                <label className="text-[10px] text-[#8592a0]">Email address<input readOnly value="jordan@acme.dev" className="mt-1.5 block w-full rounded-md border border-[#2b3440] bg-[#0c1015] px-3 py-2 text-[11px] text-[#dce2e9] outline-none" /></label>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-[9px] text-[#718092]"><Check className="h-3 w-3 text-emerald-300" aria-hidden="true" /> Account identity is managed by GitHub.</p>
            </section>

            <section id="github-integration" className="rounded-xl border border-[#252d38] bg-[#10141a] p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#303a47] bg-[#171d25]"><Github className="h-4 w-4 text-[#c5ceda]" aria-hidden="true" /></div>
                  <div><h2 className="text-sm font-semibold">GitHub integration</h2><p className="mt-1 text-[10px] text-[#7c8998]">Repository access and webhook delivery.</p></div>
                </div>
                <span className="rounded-full border border-[#303a47] bg-[#171d25] px-2.5 py-1 text-[9px] text-[#aeb9c6]">GitHub App</span>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#252d38] bg-[#0d1116] px-3.5 py-3">
                <div><p className="text-[11px] text-[#d4dce6]">Install and authorize your GitHub App</p><p className="mt-1 text-[9px] text-[#718092]">Repository access is verified against the signed-in GitHub account.</p></div>
                <Link href="/install" className="text-[10px] text-indigo-200 hover:text-indigo-100">Connect GitHub →</Link>
              </div>
            </section>

            <section id="review-behavior" className="rounded-xl border border-[#252d38] bg-[#10141a] p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#303a47] bg-[#171d25]"><SlidersHorizontal className="h-4 w-4 text-indigo-200" aria-hidden="true" /></div>
                  <div><h2 className="text-sm font-semibold">Review behavior</h2><p className="mt-1 text-[10px] text-[#7c8998]">Choose when CodeSense comments on pull requests.</p></div>
                </div>
                <Link href="/settings/rules" aria-label="Configure review rules" className="text-[#7e8b9a] hover:text-white"><ChevronRight className="h-4 w-4" aria-hidden="true" /></Link>
              </div>
              <div className="mt-3">
                <PreferenceToggle label="Automatically review new pull requests" description="Start an AI review as soon as a pull request is opened." initialValue />
                <PreferenceToggle label="Include informational findings" description="Show low-risk notes alongside actionable issues." initialValue={false} />
                <PreferenceToggle label="Review draft pull requests" description="Run reviews before the pull request is marked ready." initialValue={false} />
              </div>
            </section>

            <section id="notifications" className="rounded-xl border border-[#252d38] bg-[#10141a] p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#303a47] bg-[#171d25]"><Bell className="h-4 w-4 text-amber-200" aria-hidden="true" /></div>
                <div><h2 className="text-sm font-semibold">Notifications</h2><p className="mt-1 text-[10px] text-[#7c8998]">Stay in the loop without adding noise.</p></div>
              </div>
              <div className="mt-3">
                <PreferenceToggle label="Review completion" description="Notify me when an AI review is ready." initialValue />
                <PreferenceToggle label="Critical findings" description="Send an immediate alert for critical security or correctness issues." initialValue />
              </div>
            </section>

            <div className="flex items-center gap-2 px-1 text-[9px] text-[#697685]"><ShieldCheck className="h-3 w-3 text-emerald-300" aria-hidden="true" /> Preferences preview locally; saving to an account is not enabled yet.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
