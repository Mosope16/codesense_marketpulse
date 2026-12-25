'use client';

import { createContext, useContext } from 'react';
import type { CodeSenseAccount } from '@/lib/githubApi';

export const AccountContext = createContext<CodeSenseAccount | null>(null);

export function useAccount(): CodeSenseAccount | null {
  return useContext(AccountContext);
}
