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
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-white/[0.08] bg-black/75 px-4 backdrop-blur-xl md:px-8">
      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.12em] sm:flex">
        <span className="truncate text-white/45">{account?.workspace.name ?? 'CodeSense'}</span>
        <ChevronRight className="h-3 w-3 text-white/25" aria-hidden="true" />
        <span className="truncate text-white/90">{currentLabel}</span>
      </nav>

      <form action="/pull-requests" role="search" className="relative w-full max-w-[340px] sm:ml-auto sm:mr-2">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" aria-hidden="true" />
        <label htmlFor="global-search" className="sr-only">Search pull requests</label>
        <input
          id="global-search"
          ref={searchRef}
          name="q"
          type="search"
          placeholder="Search pull requests…"
          className="h-9 w-full rounded-lg border border-white/[0.12] bg-[#0a0a0a] pl-9 pr-12 text-xs text-white outline-none transition-colors placeholder:text-white/35 focus:border-white/35"
        />
        <kbd className="absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-white/15 px-1.5 py-0.5 font-mono text-[9px] text-white/45 md:block">⌘K</kbd>
      </form>

      <div className="flex shrink-0 items-center gap-2">
        <Link href="/settings#github-integration" className="aw-btn-ghost hidden h-9 px-3 text-xs sm:inline-flex">
          <Github className="h-3.5 w-3.5" aria-hidden="true" />
          GitHub App
        </Link>
        <Link href="/reviews" aria-label="Open reviews" className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-white/60 transition-colors hover:border-white/10 hover:bg-white/[0.05] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
          <Bell className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link href="/settings" aria-label="Account settings" className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/[0.06] text-white/85 transition-colors hover:border-white/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
          <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Sign out"
          title="Sign out"
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs text-white/60 transition-colors hover:bg-white/[0.05] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Sign out</span>
        </button>
      </div>
    </header>
  );
}
