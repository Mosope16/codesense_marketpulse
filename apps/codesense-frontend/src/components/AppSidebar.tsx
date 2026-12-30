'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Folder,
  GitPullRequest,
  LayoutDashboard,
  MessageSquare,
  Settings,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CodeSenseAccount } from '@/lib/githubApi';

const navigation = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Repositories', href: '/repositories', icon: Folder },
  { label: 'Pull requests', href: '/pull-requests', icon: GitPullRequest },
  { label: 'Reviews', href: '/reviews', icon: MessageSquare },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'Review rules', href: '/settings/rules', icon: SlidersHorizontal },
  { label: 'Settings', href: '/settings', icon: Settings },
];

export default function AppSidebar({ account }: { account: CodeSenseAccount | null }) {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-16 flex-col border-r border-white/[0.09] bg-[#050505] md:w-60">
      <div className="flex h-16 items-center gap-3 border-b border-white/[0.08] px-3 md:px-5">
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <g transform="rotate(-30 12 12)">
                <circle cx="7.3" cy="3.2" r="1.45" />
                <rect x="5.5" y="4.7" width="3.6" height="14.6" rx="1.8" />
                <rect x="14.9" y="4.7" width="3.6" height="14.6" rx="1.8" />
                <circle cx="16.7" cy="20.8" r="1.45" />
              </g>
            </svg>
          </div>
          <div className="hidden min-w-0 md:block">
            <p className="text-[14.5px] font-semibold tracking-[-0.03em] text-white">
              CodeSense<span className="font-normal text-[#9a9a9a]">.ai</span>
            </p>
            <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-white/40">Workspace</p>
          </div>
        </Link>
      </div>

      <div className="border-b border-white/[0.08] p-2.5 md:p-3">
        <div className="flex items-center gap-2.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 py-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.06] text-white/80">
            <Folder className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <div className="hidden min-w-0 flex-1 md:block">
            <p className="truncate text-[11px] font-medium text-white/90">{account?.workspace.name ?? 'Workspace'}</p>
            <p className="mt-0.5 font-mono text-[9px] text-white/45">GitHub App</p>
          </div>
        </div>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-1 px-2 py-4 md:px-3">
        {navigation.map(({ label, href, icon: Icon }) => {
          const active =
            pathname === href ||
            (pathname.startsWith(`${href}/`) &&
              !navigation.some(
                (item) =>
                  item.href !== href &&
                  item.href.startsWith(`${href}/`) &&
                  (pathname === item.href || pathname.startsWith(`${item.href}/`)),
              ));

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              title={label}
              className={cn(
                'group relative flex h-9 items-center gap-3 rounded-lg px-2.5 text-[12px] tracking-[-0.01em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
                active
                  ? 'bg-white/[0.08] font-medium text-white'
                  : 'text-[#9a9a9a] hover:bg-white/[0.04] hover:text-white',
              )}
            >
              {active && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-white" />}
              <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-white' : 'text-white/50 group-hover:text-white/80')} aria-hidden="true" />
              <span className="hidden md:block">{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/[0.08] p-2 md:p-3">
        <Link
          href="/settings"
          title="Account settings"
          className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white/80">
            <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <div className="hidden min-w-0 flex-1 md:block">
            <p className="truncate text-[11px] font-medium text-white/90">{account?.user.name || account?.user.login || 'Account'}</p>
            <p className="truncate font-mono text-[9.5px] text-white/45">@{account?.user.login ?? 'settings'}</p>
          </div>
        </Link>
      </div>
    </aside>
  );
}
