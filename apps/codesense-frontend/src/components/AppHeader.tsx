'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Bell, ChevronRight, Github, LogOut, Search, UserRound } from 'lucide-react';
import type { CodeSenseAccount } from '@/lib/githubApi';

const routeNames: Array<{ match: string; label: string }> = [
  { match: '/dashboard', label: 'Overview' },
  { match: '/settings/rules', label: 'Review rules' },
  { match: '/pull-requests', label: 'Pull requests' },
  { match: '/repositories', label: 'Repositories' },
  { match: '/reviews', label: 'Reviews' },
  { match: '/analytics', label: 'Analytics' },
  { match: '/install', label: 'Install' },
  { match: '/settings', label: 'Settings' },
];

export default function AppHeader({
  account,
  onSignOut,
}: {
  account: CodeSenseAccount | null;
  onSignOut: () => void;
}) {
  const pathname = usePathname();
  const searchRef = useRef<HTMLInputElement>(null);
  const currentLabel = pathname === '/'
    ? 'Overview'
    : routeNames.find(({ match }) => pathname.startsWith(match))?.label ?? 'Workspace';

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };

    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-12 items-center justify-between gap-3 border-b border-[#202731] bg-[#0b0d10]/95 px-4 backdrop-blur md:px-7">
      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-2 text-[10px] sm:flex">
        <span className="truncate text-[#687585]">{account?.workspace.name ?? 'CodeSense'}</span>
        <ChevronRight className="h-3 w-3 text-[#47515e]" aria-hidden="true" />
        <span className="truncate text-[#c5ceda]">{currentLabel}</span>
      </nav>

      <form action="/pull-requests" role="search" className="relative w-full max-w-[330px] sm:ml-auto sm:mr-2">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#758292]" aria-hidden="true" />
        <label htmlFor="global-search" className="sr-only">Search pull requests</label>
        <input
          id="global-search"
          ref={searchRef}
          name="q"
          type="search"
          placeholder="Search pull requests…"
          className="h-8 w-full rounded-md border border-[#29323e] bg-[#10141a] pl-8 pr-12 text-[10px] text-[#dce2e9] outline-none transition-colors placeholder:text-[#667382] focus:border-indigo-300/50 focus:ring-1 focus:ring-indigo-300/20"
        />
        <kbd className="absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-[#303a47] px-1 py-0.5 font-mono text-[8px] text-[#697685] md:block">⌘ K</kbd>
      </form>

      <div className="flex shrink-0 items-center gap-2">
        <Link href="/settings#github-integration" className="hidden items-center gap-1.5 rounded-md border border-[#303a47] bg-[#141920] px-2 py-1.5 text-[9px] text-[#c5ceda] sm:flex">
          <Github className="h-3 w-3" aria-hidden="true" />
          GitHub App
        </Link>
        <Link href="/reviews" aria-label="Open reviews" className="flex h-8 w-8 items-center justify-center rounded-md text-[#8995a3] transition-colors hover:bg-[#171d25] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
          <Bell className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link href="/settings" aria-label="Account settings" className="flex h-7 w-7 items-center justify-center rounded-full border border-[#394452] bg-[#202731] text-[#d6dee7] transition-colors hover:border-indigo-300/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
          <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Sign out"
          title="Sign out"
          className="flex h-8 items-center justify-center gap-1.5 rounded-md px-2 text-[#8995a3] transition-colors hover:bg-[#171d25] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden text-[10px] sm:inline">Sign out</span>
        </button>
      </div>
    </header>
  );
}
