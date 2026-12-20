'use client';

import Link from 'next/link';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  CircleAlert,
  Clock3,
  GitPullRequest,
  Layers3,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { mockReview } from '@/lib/mockReview';
import { recentPullRequests, repositoryActivity, reviewActivity } from '@/lib/mockDashboard';
import { cn } from '@/lib/utils';

const statCards = [
  {
    label: 'Repositories',
    value: '03',
    detail: 'All connected',
    icon: Layers3,
    color: 'text-indigo-200',
    marker: 'bg-indigo-300',
  },
  {
    label: 'Reviews today',
    value: '18',
    detail: '6 running now',
    icon: GitPullRequest,
    color: 'text-emerald-200',
    marker: 'bg-emerald-300',
  },
  {
    label: 'Findings surfaced',
    value: '42',
    detail: '2 critical · 8 warnings',
    icon: ShieldAlert,
    color: 'text-amber-200',
    marker: 'bg-amber-200',
  },
  {
    label: 'Median review time',
    value: '2m 14s',
    detail: '−18% this month',
    icon: Clock3,
    color: 'text-sky-200',
    marker: 'bg-sky-300',
  },
];

const findingStyles = {
  critical: { label: 'Critical', icon: ShieldAlert, color: 'text-rose-200', surface: 'bg-rose-400/10' },
  warning: { label: 'Warning', icon: CircleAlert, color: 'text-amber-200', surface: 'bg-amber-300/10' },
  info: { label: 'Note', icon: Sparkles, color: 'text-sky-200', surface: 'bg-sky-300/10' },
} as const;

function StatCard({ item }: { item: (typeof statCards)[number] }) {
  const Icon = item.icon;

  return (
    <article className="relative overflow-hidden rounded-xl border border-[#252d38] bg-[#11161d] p-4">
      <span className={cn('absolute inset-y-4 left-0 w-0.5 rounded-r', item.marker)} />
      <div className="flex items-start justify-between gap-3 pl-1">
        <div>
          <p className="text-[10px] text-[#8390a0]">{item.label}</p>
          <p className="mt-3 font-mono text-2xl tracking-[-0.06em] text-[#f0f3f7]">{item.value}</p>
          <p className="mt-1 text-[9px] text-[#6f7d8c]">{item.detail}</p>
        </div>
        <Icon className={cn('h-4 w-4', item.color)} aria-hidden="true" />
      </div>
    </article>
  );
}

export default function OverviewDashboard() {
  return (
    <div className="min-h-full bg-[#0b0d10] px-5 pb-10 pt-7 text-[#e9edf3] md:px-8">
      <div className="mx-auto max-w-[1500px]">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">Acme Engineering / Signal</p>
            <h1 className="text-3xl font-semibold tracking-[-0.045em]">Review signal</h1>
            <p className="mt-2 text-[12px] text-[#8692a1]">The changes worth a closer look, across every connected repository.</p>
          </div>
          <Link href="/install" className="inline-flex items-center gap-2 rounded-lg border border-[#343e4b] bg-[#171d25] px-3.5 py-2.5 text-[10px] font-medium text-[#d9e0e9] transition-colors hover:border-indigo-300/40 hover:bg-[#1d2430] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
            <Bot className="h-3.5 w-3.5 text-indigo-200" aria-hidden="true" />
            Connect a repository
            <ArrowRight className="h-3 w-3 text-[#8794a2]" aria-hidden="true" />
          </Link>
        </header>

        <section aria-label="Workspace statistics" className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map((item) => <StatCard key={item.label} item={item} />)}
        </section>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
          <section className="min-w-0 rounded-xl border border-[#252d38] bg-[#10141a]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252d38] px-4 py-4">
              <div>
                <h2 className="text-[12px] font-semibold text-[#e0e6ee]">Review activity</h2>
                <p className="mt-1 text-[10px] text-[#788595]">Reviews completed and findings returned · past 7 days</p>
              </div>
              <div className="flex items-center gap-4 font-mono text-[9px] text-[#8592a0]">
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-indigo-300" />Reviews</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-amber-200" />Findings</span>
              </div>
            </div>
            <div className="h-[250px] px-2 pb-3 pt-5">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={reviewActivity} margin={{ top: 4, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="reviewsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#9aa5ff" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#9aa5ff" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="findingsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f4cf87" stopOpacity={0.13} />
                      <stop offset="95%" stopColor="#f4cf87" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#252d38" strokeDasharray="3 5" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#778493', fontSize: 10 }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#687585', fontSize: 9 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#171d25', border: '1px solid #303a47', borderRadius: 8, color: '#e5eaf1', fontSize: 11 }}
                    labelStyle={{ color: '#adb8c6' }}
                    cursor={{ stroke: '#64748b', strokeDasharray: '3 4' }}
                  />
                  <Area type="monotone" dataKey="reviews" stroke="#a3aaff" strokeWidth={2} fill="url(#reviewsFill)" activeDot={{ r: 4, fill: '#a3aaff', stroke: '#11161d', strokeWidth: 2 }} />
                  <Area type="monotone" dataKey="findings" stroke="#e5c27c" strokeWidth={1.5} fill="url(#findingsFill)" activeDot={{ r: 3, fill: '#e5c27c', stroke: '#11161d', strokeWidth: 2 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center justify-between border-t border-[#252d38] px-4 py-3 text-[9px] text-[#718092]">
              <span>137 reviews completed</span>
              <Link href="/analytics" className="inline-flex items-center gap-1 text-indigo-200 hover:text-indigo-100">Explore analytics <ArrowUpRight className="h-3 w-3" aria-hidden="true" /></Link>
            </div>
          </section>

          <section className="rounded-xl border border-[#252d38] bg-[#10141a]">
            <div className="flex items-start justify-between border-b border-[#252d38] px-4 py-4">
              <div>
                <h2 className="text-[12px] font-semibold text-[#e0e6ee]">Repository pulse</h2>
                <p className="mt-1 text-[10px] text-[#788595]">Review volume by repository</p>
              </div>
              <span className="rounded-md border border-[#29323e] bg-[#171d25] px-2 py-1 font-mono text-[9px] text-[#8f9bab]">7d</span>
            </div>
            <div className="divide-y divide-[#242c36] px-4">
              {repositoryActivity.map((repo) => (
                <div key={repo.name} className="flex items-center gap-3 py-4">
                  <span className={cn('h-2 w-2 shrink-0 rounded-sm', repo.color)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-[10px] text-[#d5dce5]">{repo.name}</p>
                    <p className="mt-1 text-[9px] text-[#738090]">{repo.language}</p>
                  </div>
                  <span className="font-mono text-[11px] text-[#cbd3dd]">{repo.reviews}</span>
                </div>
              ))}
            </div>
            <Link href="/repositories" className="flex items-center justify-between border-t border-[#252d38] px-4 py-3 text-[9px] text-indigo-200 hover:text-indigo-100">
              All repositories <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </section>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.9fr)]">
          <section className="overflow-hidden rounded-xl border border-[#252d38] bg-[#10141a]">
            <div className="flex items-center justify-between border-b border-[#252d38] px-4 py-4">
              <div>
                <h2 className="text-[12px] font-semibold text-[#e0e6ee]">Pull requests</h2>
                <p className="mt-1 text-[10px] text-[#788595]">Your team’s most recent code changes</p>
              </div>
              <Link href="/pull-requests" className="text-[9px] text-indigo-200 hover:text-indigo-100">View all →</Link>
            </div>
            <div className="divide-y divide-[#242c36]">
              {recentPullRequests.map((pr) => (
                <Link key={pr.id} href={pr.href} target={pr.href.startsWith('http') ? '_blank' : undefined} rel={pr.href.startsWith('http') ? 'noreferrer' : undefined} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[#141a22]">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-medium text-[#d9e0e9]">{pr.title}</p>
                    <p className="mt-1 truncate font-mono text-[9px] text-[#768393]">{pr.repo} · #{pr.number} · {pr.author}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[9px] text-[#7e8b99]">{pr.files} files</span>
                    <span className={cn('rounded-full border px-2 py-1 text-[9px]', pr.statusClass)}>{pr.status}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-[#252d38] bg-[#10141a]">
            <div className="flex items-start justify-between border-b border-[#252d38] px-4 py-4">
              <div>
                <h2 className="text-[12px] font-semibold text-[#e0e6ee]">Needs a human</h2>
                <p className="mt-1 text-[10px] text-[#788595]">The highest-signal AI findings</p>
              </div>
              <span className="rounded-full border border-rose-300/20 bg-rose-400/10 px-2 py-1 font-mono text-[9px] text-rose-200">2 open</span>
            </div>
            <div className="space-y-2 p-3">
              {mockReview.comments.slice(0, 2).map((comment) => {
                const config = findingStyles[comment.severity];
                const Icon = config.icon;
                return (
                  <Link key={comment.id} href={`/reviews/${mockReview.id}`} className="flex gap-2.5 rounded-lg border border-[#252d38] bg-[#11161d] p-3 transition-colors hover:border-[#394452]">
                    <span className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md', config.surface, config.color)}><Icon className="h-3.5 w-3.5" aria-hidden="true" /></span>
                    <span className="min-w-0">
                      <span className={cn('block text-[9px] font-semibold uppercase tracking-[0.12em]', config.color)}>{config.label} · {comment.filePath.split('/').pop()}:{comment.lineNumber}</span>
                      <span className="mt-1 block line-clamp-2 text-[10px] leading-4 text-[#aeb9c6]">{comment.message}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
            <Link href={`/reviews/${mockReview.id}`} className="flex items-center justify-between border-t border-[#252d38] px-4 py-3 text-[9px] text-[#8794a2] hover:text-white">
              Open review workspace <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
