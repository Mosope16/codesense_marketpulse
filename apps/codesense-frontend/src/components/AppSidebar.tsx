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
} from 'lucide-react';
import { cn } from '@/lib/utils';

const navigation = [
  { label: 'Overview', href: '/', icon: LayoutDashboard },
  { label: 'Repositories', href: '/repositories', icon: Folder },
  { label: 'Pull requests', href: '/pull-requests', icon: GitPullRequest },
  { label: 'Reviews', href: '/reviews', icon: MessageSquare },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'Review rules', href: '/settings/rules', icon: SlidersHorizontal },
  { label: 'Settings', href: '/settings', icon: Settings },
];

export default function AppSidebar() {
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
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#293143] font-mono text-[9px] font-semibold text-[#cbd3ff]">AE</div>
          <div className="hidden min-w-0 flex-1 md:block">
            <p className="truncate text-[10px] font-medium text-[#d9dfe8]">Acme Engineering</p>
            <p className="mt-0.5 text-[9px] text-[#778493]">Workspace</p>
          </div>
        </div>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-1 px-2 py-4">
        {navigation.map(({ label, href, icon: Icon }) => {
          const active = href === '/'
            ? pathname === href
            : pathname === href || pathname.startsWith(`${href}/`);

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
        <div className="mb-2 hidden items-center gap-2 rounded-md px-2 py-1.5 md:flex">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-30" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-300" />
          </span>
          <span className="text-[9px] text-[#8592a0]">All systems operational</span>
        </div>
        <Link
          href="/settings"
          title="Account settings"
          className="flex items-center gap-2.5 rounded-lg px-1.5 py-2 text-left transition-colors hover:bg-[#171c23] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#343e4a] bg-[#202731] text-[10px] font-semibold text-[#cbd4df]">JD</div>
          <div className="hidden min-w-0 flex-1 md:block">
            <p className="truncate text-[10px] font-medium text-[#d6dde6]">Jordan Davis</p>
            <p className="truncate text-[9px] text-[#738090]">Engineering lead</p>
          </div>
        </Link>
      </div>
    </aside>
  );
}
