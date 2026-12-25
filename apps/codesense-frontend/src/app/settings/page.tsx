'use client';

import Link from 'next/link';
import { Bell, Bot, ChevronRight, Github, SlidersHorizontal, UserRound } from 'lucide-react';
import { useAccount } from '@/lib/accountContext';

export default function SettingsPage() {
  const account = useAccount();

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
                <div><h2 className="text-sm font-semibold">Account</h2><p className="mt-1 text-[10px] text-[#7c8998]">GitHub identity and CodeSense workspace.</p></div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-[#252d38] bg-[#0d1116] px-3.5 py-3">
                  <p className="text-[9px] text-[#718092]">GitHub account</p>
                  {account ? (
                    <a href={account.user.html_url} target="_blank" rel="noreferrer" className="mt-1 block truncate text-[11px] text-[#dce2e9] hover:text-indigo-200">
                      {account.user.name || account.user.login} <span className="text-[#8290a0]">(@{account.user.login})</span>
                    </a>
                  ) : <p className="mt-1 text-[11px] text-[#8290a0]">Unavailable</p>}
                </div>
                <div className="rounded-lg border border-[#252d38] bg-[#0d1116] px-3.5 py-3">
                  <p className="text-[9px] text-[#718092]">Workspace</p>
                  <p className="mt-1 truncate text-[11px] text-[#dce2e9]">{account?.workspace.name ?? 'Unavailable'}</p>
                </div>
              </div>
              <p className="mt-3 text-[9px] text-[#718092]">Private email is not requested or stored.</p>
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
              <p className="mt-4 rounded-lg border border-[#252d38] bg-[#0d1116] px-3.5 py-3 text-[10px] leading-5 text-[#8592a0]">Global review preferences are not available yet. Automated review settings can be managed for each connected repository.</p>
              <Link href="/repositories" className="mt-3 inline-flex text-[10px] text-indigo-200 hover:text-indigo-100">Manage repository settings →</Link>
            </section>

            <section id="notifications" className="rounded-xl border border-[#252d38] bg-[#10141a] p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#303a47] bg-[#171d25]"><Bell className="h-4 w-4 text-amber-200" aria-hidden="true" /></div>
                <div><h2 className="text-sm font-semibold">Notifications</h2><p className="mt-1 text-[10px] text-[#7c8998]">Stay in the loop without adding noise.</p></div>
              </div>
              <p className="mt-4 rounded-lg border border-[#252d38] bg-[#0d1116] px-3.5 py-3 text-[10px] leading-5 text-[#8592a0]">Notification preferences are not available from the current API.</p>
            </section>

          </div>
        </div>
      </div>
    </div>
  );
}
