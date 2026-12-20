import type { ReviewRule } from '@/types/reviewRule';

export const mockReviewRules: ReviewRule[] = [
  {
    id: 'hardcoded-secrets',
    name: 'No hardcoded secrets',
    category: 'Security',
    severity: 'critical',
    enabled: true,
    description: 'Flag credentials, tokens, and private keys embedded in source.',
    prompt: 'Detect hardcoded credentials and explain the deployment risk. Suggest using a secret manager or environment configuration.',
  },
  {
    id: 'short-lived-tokens',
    name: 'Short-lived access tokens',
    category: 'Security',
    severity: 'warning',
    enabled: true,
    description: 'Watch for token lifetime increases and weak verification.',
    prompt: 'Review token creation and validation changes. Call out longer-lived access tokens or missing signature checks.',
  },
  {
    id: 'unbounded-queries',
    name: 'Bound expensive queries',
    category: 'Performance',
    severity: 'warning',
    enabled: true,
    description: 'Catch unbounded reads and repeated work in hot paths.',
    prompt: 'Look for avoidable repeated computation, unbounded database access, and blocking work in request paths.',
  },
  {
    id: 'async-error-paths',
    name: 'Async error paths',
    category: 'Bugs',
    severity: 'critical',
    enabled: true,
    description: 'Check new async flows for unhandled failures and race conditions.',
    prompt: 'Inspect async changes for missing error handling, unsafe concurrency, and state updates after teardown.',
  },
  {
    id: 'comment-signal',
    name: 'Actionable comments',
    category: 'Style',
    severity: 'info',
    enabled: false,
    description: 'Avoid comments that restate the code without adding context.',
    prompt: 'Suggest comments only when they explain intent, constraints, or a non-obvious trade-off.',
  },
];
