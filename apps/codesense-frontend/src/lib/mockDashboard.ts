export const reviewActivity = [
  { day: 'Mon', reviews: 16, findings: 9 },
  { day: 'Tue', reviews: 23, findings: 14 },
  { day: 'Wed', reviews: 19, findings: 11 },
  { day: 'Thu', reviews: 31, findings: 18 },
  { day: 'Fri', reviews: 26, findings: 13 },
  { day: 'Sat', reviews: 12, findings: 5 },
  { day: 'Sun', reviews: 18, findings: 8 },
];

export const repositoryActivity = [
  { name: 'codesense-platform', language: 'TypeScript', reviews: 28, color: 'bg-indigo-300' },
  { name: 'api-gateway', language: 'Python', reviews: 16, color: 'bg-emerald-300' },
  { name: 'frontend-dashboard', language: 'TypeScript', reviews: 9, color: 'bg-amber-200' },
];

export const recentPullRequests = [
  {
    id: 'review-1',
    repo: 'codesense-platform',
    number: 42,
    title: 'Add JWT authentication to the API gateway',
    author: 'jane-dev',
    status: 'Reviewing',
    statusClass: 'border-indigo-300/20 bg-indigo-400/10 text-indigo-200',
    files: 3,
    href: '/reviews/review-1',
  },
  {
    id: 'review-2',
    repo: 'api-gateway',
    number: 38,
    title: 'Rotate service credentials on deploy',
    author: 'mika-ops',
    status: 'Needs review',
    statusClass: 'border-amber-300/20 bg-amber-300/10 text-amber-200',
    files: 6,
    href: 'https://github.com/acme/api-gateway/pull/38',
  },
  {
    id: 'review-3',
    repo: 'frontend-dashboard',
    number: 27,
    title: 'Replace legacy chart filters',
    author: 'sam-code',
    status: 'Complete',
    statusClass: 'border-emerald-300/20 bg-emerald-400/10 text-emerald-200',
    files: 4,
    href: 'https://github.com/acme/frontend-dashboard/pull/27',
  },
];
