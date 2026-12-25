'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import AppSidebar from '@/components/AppSidebar';
import {
  getCodeSenseAccount,
  GitHubApiError,
  signOutFromCodeSense,
  type CodeSenseAccount,
} from '@/lib/githubApi';
import { AccountContext } from '@/lib/accountContext';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLandingPage = pathname === '/';
  const [account, setAccount] = useState<CodeSenseAccount | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [signOutError, setSignOutError] = useState('');

  useEffect(() => {
    if (isLandingPage) return;
    let active = true;
    setIsCheckingSession(true);
    setSessionError('');
    getCodeSenseAccount().then(
      (result) => {
        if (active) setAccount(result);
      },
      (cause: unknown) => {
        if (!active) return;
        if (cause instanceof GitHubApiError && cause.status === 401) {
          setAccount(null);
          router.replace('/');
          return;
        }
        setAccount(null);
        setSessionError(cause instanceof Error ? cause.message : 'Could not verify your session.');
      },
    ).finally(() => {
      if (active) setIsCheckingSession(false);
    });
    return () => { active = false; };
  }, [isLandingPage, pathname, router]);

  if (isLandingPage) return <>{children}</>;

  const handleSignOut = async () => {
    setSignOutError('');
    try {
      await signOutFromCodeSense();
      setAccount(null);
      router.replace('/');
    } catch (cause) {
      setSignOutError(cause instanceof Error ? cause.message : 'Could not sign out.');
    }
  };

  if (isCheckingSession || (!account && !sessionError)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0b0d10] text-sm text-[#9ba7b5]" role="status">
        Verifying your CodeSense session…
      </main>
    );
  }

  if (sessionError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0b0d10] px-5 text-[#e9edf3]">
        <div className="max-w-md rounded-xl border border-rose-300/20 bg-[#10141a] p-6 text-center">
          <h1 className="text-sm font-semibold">Could not verify your session</h1>
          <p role="alert" className="mt-2 text-xs leading-5 text-rose-200">{sessionError}</p>
          <button type="button" onClick={() => router.replace('/')} className="mt-4 rounded-md bg-indigo-300 px-3 py-2 text-xs font-semibold text-[#11131a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-200">
            Return to CodeSense
          </button>
        </div>
      </main>
    );
  }

  return (
    <>
      <AppSidebar account={account} />
      <div className="min-w-0 flex-1 pl-16 md:pl-60">
        <AppHeader account={account} onSignOut={handleSignOut} />
        {signOutError && <p role="alert" className="border-b border-rose-300/20 bg-rose-400/[0.07] px-5 py-2 text-xs text-rose-200">{signOutError}</p>}
        <AccountContext.Provider value={account}>
          <main>{children}</main>
        </AccountContext.Provider>
      </div>
    </>
  );
}
