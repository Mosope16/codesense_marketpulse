'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Code2,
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
    <aside className="fixed inset-y-0 left-0 z-30 flex w-16 flex-col border-r border-[#222a34] bg-[#0e1116] md:w-60">
      <div className="flex h-[68px] items-center gap-3 border-b border-[#202731] px-3 md:px-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-300/20 bg-indigo-400/10 text-indigo-200">
          <Code2 className="h-[18px] w-[18px]" aria-hidden="true" />
        </div>
        <div className="hidden min-w-0 md:block">
          <p className="text-[13px] font-semibold tracking-[-0.03em] text-[#edf0f5]">CodeSense</p>
          <p className="mt-0.5 text-[9px] uppercase tracking-[0.16em] text-[#707d8d]">Code intelligence</p>
        </div>
      </div>

      <div className="border-b border-[#202731] p-2.5 md:p-3">
        <div className="flex items-center gap-2 rounded-lg border border-[#272f3a] bg-[#141920] px-2 py-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#293143] text-[#cbd3ff]">
            <Folder className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <div className="hidden min-w-0 flex-1 md:block">
            <p className="truncate text-[10px] font-medium text-[#d9dfe8]">{account?.workspace.name ?? 'Workspace'}</p>
            <p className="mt-0.5 text-[9px] text-[#778493]">CodeSense</p>
          </div>
        </div>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-1 px-2 py-4">
        {navigation.map(({ label, href, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              title={label}
              className={cn(
                'group relative flex h-9 items-center gap-3 rounded-lg px-2.5 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400',
                active
                  ? 'bg-[#1b2029] text-[#edf0f5]'
                  : 'text-[#8491a0] hover:bg-[#171c23] hover:text-[#d4dce6]',
              )}
            >
              {active && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-indigo-300" />}
              <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-indigo-200' : 'text-[#798696] group-hover:text-[#b9c3cf]')} aria-hidden="true" />
              <span className="hidden md:block">{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#202731] p-2 md:p-3">
        <Link
          href="/settings"
          title="Account settings"
          className="flex items-center gap-2.5 rounded-lg px-1.5 py-2 text-left transition-colors hover:bg-[#171c23] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#343e4a] bg-[#202731] text-[#cbd4df]">
            <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <div className="hidden min-w-0 flex-1 md:block">
            <p className="truncate text-[10px] font-medium text-[#d6dde6]">{account?.user.name || account?.user.login || 'Account'}</p>
            <p className="truncate text-[9px] text-[#738090]">@{account?.user.login ?? 'Settings'}</p>
          </div>
        </Link>
      </div>
    </aside>
  );
}
