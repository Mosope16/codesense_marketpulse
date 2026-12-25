export const HERO_BG_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260423_084718_72a17915-4964-4059-afcd-22d59399b72e.mp4';

export type SlideTone = 'rose' | 'amber' | 'indigo' | 'emerald' | 'sky';

export interface HeroSlide {
  id: string;
  headlineTop: string;
  headlineItalic: string;
  headlineBottom: string;
  badge: string;
  category: string;
  title: string;
  description: string;
  points: string[];
  tone: SlideTone;
}

export interface DiffLine {
  lineNumber: string;
  kind: 'context' | 'removed' | 'added' | 'flag-high' | 'flag-medium';
  code: string;
}

export interface DemoFinding {
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  location: string;
  explanation: string;
}

export interface DemoItem {
  id: string;
  label: string;
  sublabel: string;
  title: string;
  fileName: string;
  caption: string;
  tone: SlideTone;
  lines: DiffLine[];
  findings: DemoFinding[];
}

export interface HowItWorksStep {
  number: string;
  title: string;
  description: string;
}

export interface FeatureHighlight {
  title: string;
  description: string;
  tone: SlideTone;
}

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'security',
    headlineTop: 'Catch ',
    headlineItalic: 'every bug',
    headlineBottom: 'before it reaches production.',
    badge: 'Security',
    category: '01 / SECURITY',
    title: 'Vulnerability Detection',
    description:
      'Spot injection risks, unsafe auth checks, and leaked secrets right inside the pull request diff.',
    points: [
      'SQL & command injection pattern checks',
      'Missing auth & permission guard alerts',
      'Hardcoded secret and token detection',
      'Severity-ranked findings with clear fixes',
    ],
    tone: 'rose',
  },
  {
    id: 'performance',
    headlineTop: 'Review ',
    headlineItalic: 'every PR',
    headlineBottom: 'without slowing down shipping.',
    badge: 'Performance',
    category: '02 / PERFORMANCE',
    title: 'Bottleneck Detection',
    description:
      'Catch expensive loops, N+1 queries, and blocking calls before they slow down your app.',
    points: [
      'N+1 database query identification',
      'Unbounded loop & memory growth flags',
      'Blocking I/O inside async request paths',
      'Concrete refactoring suggestions',
    ],
    tone: 'amber',
  },
  {
    id: 'pr-reviews',
    headlineTop: 'Automate ',
    headlineItalic: 'PR reviews',
    headlineBottom: 'with real diff context.',
    badge: 'PR Reviews',
    category: '03 / GITHUB PRS',
    title: 'Line-by-Line Feedback',
    description:
      'Triggered automatically by GitHub webhooks whenever a pull request is opened or updated.',
    points: [
      'Real-time status via WebSocket stream',
      'Structured summary + inline diff comments',
      'Confidence score on every finding',
      'Full review history in your dashboard',
    ],
    tone: 'indigo',
  },
  {
    id: 'rules',
    headlineTop: 'Enforce ',
    headlineItalic: 'your rules',
    headlineBottom: 'across every repository.',
    badge: 'Custom Rules',
    category: '04 / STANDARDS',
    title: 'Configurable Rule Sets',
    description:
      'Tailor severity thresholds and focus areas per repository so feedback matches how your team ships.',
    points: [
      'Per-repository rule toggles',
      'Focus on bugs, security, or style',
      'Noise reduction for low-value nits',
      'Consistent standards across every PR',
    ],
    tone: 'sky',
  },
  {
    id: 'privacy',
    headlineTop: 'Connect ',
    headlineItalic: 'GitHub',
    headlineBottom: 'only when you choose.',
    badge: 'Privacy First',
    category: '05 / ACCESS',
    title: 'Identity ≠ Repo Access',
    description:
      'Signing in verifies your identity only. Repository access stays completely off until you install the App.',
    points: [
      'No repo scopes requested at sign-in',
      'OAuth tokens stay strictly server-side',
      'Pick exact repositories to include',
      'Revoke access anytime from GitHub',
    ],
    tone: 'emerald',
  },
];

export const HERO_STATS = [
  'Identity-only GitHub OAuth',
  'Inline diff findings with fixes',
  'Real-time webhook streaming',
];

export const LANGUAGE_PILLS = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Go',
  'Java',
  'Rust',
  'SQL',
  'Docker',
];

export const DEMO_ITEMS: DemoItem[] = [
  {
    id: 'security',
    label: 'Security',
    sublabel: 'Catch injection & secret leaks',
    title: 'Security Vulnerability Check',
    fileName: 'src/api/users.ts',
    caption:
      'Flags unsafe query construction and explains the parameterized fix right below the diff.',
    tone: 'rose',
    lines: [
      { lineNumber: '12', kind: 'context', code: 'export async function findUser(req: Request) {' },
      { lineNumber: '13', kind: 'context', code: '  const email = req.query.email as string;' },
      {
        lineNumber: '14',
        kind: 'flag-high',
        code: '- const sql = `SELECT * FROM users WHERE email = \'${email}\'`;',
      },
      {
        lineNumber: '14',
        kind: 'added',
        code: '+ const sql = \'SELECT id, email FROM users WHERE email = $1\';',
      },
      { lineNumber: '15', kind: 'added', code: '+ return db.query(sql, [email]);' },
      { lineNumber: '16', kind: 'context', code: '}' },
    ],
    findings: [
      {
        severity: 'CRITICAL',
        title: 'SQL injection via interpolated query parameter',
        location: 'src/api/users.ts:14',
        explanation:
          'User-controlled `email` is interpolated directly into SQL. Use parameterized bindings (`$1`) and avoid `SELECT *` to prevent data exposure.',
      },
    ],
  },
  {
    id: 'bugs',
    label: 'Bug Detection',
    sublabel: 'Null checks & edge cases',
    title: 'Runtime Null Dereference',
    fileName: 'src/lib/billing.ts',
    caption:
      'Spots missing guards on optional lookups before a PR ships an unhandled TypeError.',
    tone: 'amber',
    lines: [
      { lineNumber: '38', kind: 'context', code: 'export function getPlanLabel(account: Account) {' },
      { lineNumber: '39', kind: 'context', code: '  const sub = account.subscriptions[0];' },
      { lineNumber: '40', kind: 'flag-high', code: '- return sub.plan.name.toUpperCase();' },
      { lineNumber: '40', kind: 'added', code: '+ if (!sub?.plan?.name) return \'Free\';' },
      { lineNumber: '41', kind: 'added', code: '+ return sub.plan.name.toUpperCase();' },
      { lineNumber: '42', kind: 'context', code: '}' },
    ],
    findings: [
      {
        severity: 'HIGH',
        title: 'Possible undefined access on empty subscriptions',
        location: 'src/lib/billing.ts:40',
        explanation:
          'New accounts can have an empty `subscriptions` array. Guard `sub?.plan?.name` before calling `.toUpperCase()`.',
      },
    ],
  },
  {
    id: 'performance',
    label: 'Performance',
    sublabel: 'N+1 queries & blocking I/O',
    title: 'N+1 Database Query in Loop',
    fileName: 'app/services/reviews.py',
    caption:
      'Highlights per-item database calls inside loops and recommends batched queries.',
    tone: 'indigo',
    lines: [
      { lineNumber: '21', kind: 'context', code: 'async def load_review_authors(db, reviews):' },
      { lineNumber: '22', kind: 'context', code: '    authors = {}' },
      { lineNumber: '23', kind: 'flag-medium', code: '    for review in reviews:' },
      {
        lineNumber: '24',
        kind: 'flag-high',
        code: '-       authors[review.id] = await db.get_user(review.author_id)',
      },
      { lineNumber: '24', kind: 'added', code: '+   ids = {r.author_id for r in reviews}' },
      { lineNumber: '25', kind: 'added', code: '+   authors = await db.get_users_by_ids(ids)' },
    ],
    findings: [
      {
        severity: 'MEDIUM',
        title: 'Sequential DB round-trips inside loop',
        location: 'app/services/reviews.py:24',
        explanation:
          'Issues one query per review. Collect unique author IDs and fetch them in a single batched call.',
      },
    ],
  },
  {
    id: 'rules',
    label: 'Custom Rules',
    sublabel: 'Enforce team conventions',
    title: 'Repository Rule Violation',
    fileName: 'src/webhooks/github.ts',
    caption:
      'Applies your repository’s configured review rules alongside general AI analysis.',
    tone: 'sky',
    lines: [
      { lineNumber: '47', kind: 'context', code: 'export async function handleWebhook(req: Request) {' },
      { lineNumber: '48', kind: 'context', code: '  const event = await req.json();' },
      { lineNumber: '49', kind: 'flag-high', code: '- console.log(\'received webhook\', event);' },
      {
        lineNumber: '49',
        kind: 'added',
        code: '+ logger.info({ action: event.action }, \'webhook.received\');',
      },
      { lineNumber: '50', kind: 'context', code: '  return enqueueReview(event);' },
      { lineNumber: '51', kind: 'context', code: '}' },
    ],
    findings: [
      {
        severity: 'LOW',
        title: 'Rule: use structured logger instead of console.log',
        location: 'src/webhooks/github.ts:49',
        explanation:
          'Matched team rule `no-raw-webhook-logs`. Logging full payloads can leak sensitive repository metadata.',
      },
    ],
  },
  {
    id: 'summary',
    label: 'PR Summary',
    sublabel: 'Clear context for reviewers',
    title: 'Automated Pull Request Digest',
    fileName: 'PR #142 · feat/webhook-retries',
    caption:
      'Gives human reviewers an immediate overview of risk, changed files, and next actions.',
    tone: 'emerald',
    lines: [
      {
        lineNumber: '01',
        kind: 'context',
        code: 'Summary: Adds exponential backoff to webhook delivery.',
      },
      {
        lineNumber: '02',
        kind: 'added',
        code: '+ Risk level: Low (2 files changed, +48 / -12)',
      },
      {
        lineNumber: '03',
        kind: 'added',
        code: '+ Checks: 0 critical · 1 medium · 1 suggestion',
      },
      {
        lineNumber: '04',
        kind: 'context',
        code: 'Key finding: Cap retry delay at 60s to avoid queue stall.',
      },
      {
        lineNumber: '05',
        kind: 'context',
        code: 'Status: Ready for human approval after fix.',
      },
    ],
    findings: [
      {
        severity: 'MEDIUM',
        title: 'Unbounded exponential backoff delay',
        location: 'worker/webhook_sender.py:63',
        explanation:
          'With `retries = 10`, `2 ** retries` reaches 17+ minutes. Clamp the delay with `min(delay, 60)`.',
      },
    ],
  },
];

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    number: '01',
    title: 'Sign in with GitHub',
    description:
      'Authenticate in seconds with identity-only OAuth. No repository permissions are requested during sign-in.',
  },
  {
    number: '02',
    title: 'Choose your repositories',
    description:
      'Install the GitHub App only when you are ready and pick the exact repositories CodeSense should review.',
  },
  {
    number: '03',
    title: 'Get instant PR feedback',
    description:
      'Every new or updated pull request triggers an automated review with severity-ranked findings and suggested fixes.',
  },
];

export const PIPELINE_CHECKLIST = [
  {
    ok: true,
    text: 'Triggered automatically by GitHub pull request webhooks',
  },
  {
    ok: true,
    text: 'Live review status streamed to your dashboard over WebSockets',
  },
  {
    ok: true,
    text: 'Custom review rules applied per repository before posting',
  },
  {
    ok: true,
    text: 'Repository access stays revocable anytime from GitHub settings',
  },
];

export const PIPELINE_LOG_LINES: Array<{
  prefix?: string;
  text: string;
  tone: 'cmd' | 'muted' | 'ok' | 'high' | 'medium' | 'info';
}> = [
  { prefix: 'event', text: 'pull_request.opened  acme/payments#142', tone: 'cmd' },
  { text: '→ Webhook signature verified (HMAC-SHA256)', tone: 'muted' },
  { text: '✓ Queued review job cs_rev_9f3ab1 (3 files, +84 / -19)', tone: 'ok' },
  { text: '→ Loading repository rule set: security-strict', tone: 'muted' },
  { text: '→ Analyzing diff hunks across 3 files...', tone: 'info' },
  { prefix: '[HIGH]', text: 'src/api/users.ts:14  SQL injection risk', tone: 'high' },
  { prefix: '[MED]', text: 'src/lib/billing.ts:40  Missing null guard', tone: 'medium' },
  { text: '✓ Posted inline review comments to PR #142', tone: 'ok' },
  { text: '✓ Broadcasted update to dashboard WebSocket', tone: 'ok' },
];

export const FEATURE_HIGHLIGHTS: FeatureHighlight[] = [
  {
    title: 'Deep PR Analysis',
    description:
      'Goes beyond basic linting—reasons over diff context to catch logic bugs, security gaps, and edge cases.',
    tone: 'indigo',
  },
  {
    title: 'Real-Time Updates',
    description:
      'GitHub webhooks trigger reviews automatically, and WebSockets push progress straight to your dashboard.',
    tone: 'emerald',
  },
  {
    title: 'Team Rule Sets',
    description:
      'Configure review rules and focus areas per repository so feedback reflects your team’s actual standards.',
    tone: 'amber',
  },
];

export const PRIVACY_STEPS = [
  'GitHub sign-in verifies identity only',
  'OAuth tokens stay server-side and are never returned to the browser',
  'Repository access stays off until you install the GitHub App',
  'Choose exactly which repositories CodeSense can access',
];

export interface FloatingCodeSnippet {
  text: string;
  top: string;
  direction: 'ltr' | 'rtl';
  duration: string;
  delay: string;
}

export const HERO_FLOATING_SNIPPETS: FloatingCodeSnippet[] = [
  {
    text: 'const review = await analyzePullRequest(diff);',
    top: '14%',
    direction: 'ltr',
    duration: '38s',
    delay: '-4s',
  },
  {
    text: 'if (severity === "CRITICAL") flagFinding(line);',
    top: '28%',
    direction: 'rtl',
    duration: '44s',
    delay: '-18s',
  },
  {
    text: 'verifyWebhookSignature(payload, hmacHeader);',
    top: '44%',
    direction: 'ltr',
    duration: '42s',
    delay: '-26s',
  },
  {
    text: 'await pr.postInlineComment({ path, line, suggestion });',
    top: '62%',
    direction: 'rtl',
    duration: '48s',
    delay: '-10s',
  },
  {
    text: 'const rules = await loadRuleSet(repo.id);',
    top: '76%',
    direction: 'ltr',
    duration: '40s',
    delay: '-22s',
  },
];
