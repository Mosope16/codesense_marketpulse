'use client';

import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Clock3, Download, ShieldAlert, Sparkles } from 'lucide-react';
import type { AnalyticsData } from '@/types/analytics';

const emptyAnalytics: AnalyticsData = {
  cycleTime: [],
  defectDetection: [],
  aiAccuracy: [],
  reviewVolume: [],
  severityBreakdown: [],
};

function percentage(value: number) {
  return value <= 1 ? value * 100 : value;
}

function ChartPanel({ title, detail, children }: { title: string; detail: string; children: React.ReactNode }) {
  return (
    <section className="aw-surface overflow-hidden">
      <div className="border-b border-white/[0.08] px-5 py-4">
        <h2 className="text-sm font-medium text-white">{title}</h2>
        <p className="mt-0.5 text-xs text-[#9a9a9a]">{detail}</p>
      </div>
      <div className="h-[240px] px-3 pb-4 pt-5">{children}</div>
    </section>
  );
}

const tooltipStyle = {
  backgroundColor: '#0d0d0d',
  border: '1px solid rgba(255,255,255,0.16)',
  borderRadius: 8,
  color: '#ffffff',
  fontSize: 11,
};

export default function AnalyticsDashboard({ data }: { data?: AnalyticsData } = {}) {
  const analytics = data ?? emptyAnalytics;
  const [range, setRange] = useState('30');
  const rangeLength = Number(range);
  const cycleTime = useMemo(() => analytics.cycleTime.slice(-rangeLength), [analytics.cycleTime, rangeLength]);
  const defectDetection = useMemo(() => analytics.defectDetection.slice(-rangeLength), [analytics.defectDetection, rangeLength]);
  const aiAccuracy = useMemo(
    () => analytics.aiAccuracy.slice(-rangeLength).map((item) => ({ ...item, accuracy: percentage(item.accuracy) })),
    [analytics.aiAccuracy, rangeLength],
  );
  const reviewVolume = useMemo(
    () => (analytics.reviewVolume ?? analytics.cycleTime.map((item, index) => ({
      date: item.date,
      reviews: analytics.defectDetection[index]?.total ?? 0,
    }))).slice(-rangeLength),
    [analytics.cycleTime, analytics.defectDetection, analytics.reviewVolume, rangeLength],
  );
  const severityBreakdown = analytics.severityBreakdown ?? [];
  const totalReviews = reviewVolume.reduce((sum, item) => sum + item.reviews, 0);
  const totalFindings = defectDetection.reduce((sum, item) => sum + item.detected, 0);
  const averageHours = cycleTime.reduce((sum, item) => sum + item.hours, 0) / Math.max(cycleTime.length, 1);
  const averageAccuracy = aiAccuracy.reduce((sum, item) => sum + item.accuracy, 0) / Math.max(aiAccuracy.length, 1);

  if (!data) {
    return (
      <div className="min-h-full bg-black px-5 pb-12 pt-8 text-white md:px-8">
        <div className="mx-auto max-w-[1440px]">
          <header className="mb-8">
            <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#9a9a9a]">
              [ 04 ] Engineering intelligence / Trends
            </p>
            <h1 className="text-[clamp(1.9rem,3.4vw,2.6rem)] font-medium leading-[1.08] tracking-[-0.04em] text-white">
              Review{' '}
              <em className="font-serif text-[1.12em] font-normal italic text-[#9a9a9a]">
                analytics
              </em>
            </h1>
            <p className="mt-2 text-sm text-[#9a9a9a]">Metrics are shown only when the review analytics API supplies real data.</p>
          </header>
          <section className="aw-surface p-7 md:p-9">
            <h2 className="text-sm font-medium text-white">Analytics are not available yet</h2>
            <p className="mt-2 max-w-2xl text-xs leading-6 text-[#9a9a9a]">
              The current gateway does not expose review history, finding accuracy, or duration aggregates. No sample charts or summary values are displayed.
            </p>
          </section>
        </div>
      </div>
    );
  }

  const exportCsv = () => {
    const escapeCell = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
    const rows = cycleTime.map((item, index) => [
      item.date,
      item.hours,
      reviewVolume[index]?.reviews ?? 0,
      defectDetection[index]?.detected ?? 0,
      aiAccuracy[index]?.accuracy ?? 0,
    ]);
    const csv = [
      ['date', 'reviewDurationHours', 'reviews', 'findingsDetected', 'aiAccuracyPercent'],
      ...rows,
    ].map((row) => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `codesense-analytics-${range}d.csv`;
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-full bg-black px-5 pb-12 pt-8 text-white md:px-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#9a9a9a]">
              [ 04 ] Engineering intelligence / Trends
            </p>
            <h1 className="text-[clamp(1.9rem,3.4vw,2.6rem)] font-medium leading-[1.08] tracking-[-0.04em] text-white">
              Review{' '}
              <em className="font-serif text-[1.12em] font-normal italic text-[#9a9a9a]">
                analytics
              </em>
            </h1>
            <p className="mt-2 text-sm text-[#9a9a9a]">Measure the signal in your team’s AI-assisted code reviews.</p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="range-picker" className="sr-only">Analytics date range</label>
            <select
              id="range-picker"
              value={range}
              onChange={(event) => setRange(event.target.value)}
              className="h-9 rounded-lg border border-white/[0.12] bg-[#0a0a0a] px-3 text-xs text-white outline-none focus:border-white/35"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
            <button type="button" onClick={exportCsv} className="aw-btn-solid h-9 px-3.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export CSV
            </button>
          </div>
        </header>

        <section aria-label="Analytics summary" className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="aw-surface p-5">
            <div className="flex items-center justify-between text-xs text-[#9a9a9a]"><span>Total reviews</span><Sparkles className="h-3.5 w-3.5 text-white/70" aria-hidden="true" /></div>
            <p className="mt-4 font-mono text-3xl text-white tabular-nums">{totalReviews}</p>
            <p className="mt-1 text-[11px] text-white/45">Selected date range</p>
          </div>
          <div className="aw-surface p-5">
            <div className="flex items-center justify-between text-xs text-[#9a9a9a]"><span>Findings detected</span><ShieldAlert className="h-3.5 w-3.5 text-white/70" aria-hidden="true" /></div>
            <p className="mt-4 font-mono text-3xl text-white tabular-nums">{totalFindings}</p>
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-white/45">{severityBreakdown[0]?.count ?? 0} critical findings</p>
          </div>
          <div className="aw-surface p-5">
            <div className="flex items-center justify-between text-xs text-[#9a9a9a]"><span>AI accuracy</span><Sparkles className="h-3.5 w-3.5 text-white/70" aria-hidden="true" /></div>
            <p className="mt-4 font-mono text-3xl text-white tabular-nums">{Math.round(averageAccuracy)}%</p>
            <p className="mt-1 text-[11px] text-white/45">Selected date range</p>
          </div>
          <div className="aw-surface p-5">
            <div className="flex items-center justify-between text-xs text-[#9a9a9a]"><span>Avg. review duration</span><Clock3 className="h-3.5 w-3.5 text-white/70" aria-hidden="true" /></div>
            <p className="mt-4 font-mono text-3xl text-white tabular-nums">{averageHours.toFixed(0)}h</p>
            <p className="mt-1 text-[11px] text-white/45">Mean of returned data points</p>
          </div>
        </section>

        <div className="grid gap-4 xl:grid-cols-2">
          <ChartPanel title="Total reviews over time" detail={`Daily review volume · past ${range} days`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={reviewVolume} margin={{ top: 4, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="reviewArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#ffffff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.08)" strokeDasharray="3 5" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#888888', fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#666666', fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="reviews" stroke="#ffffff" strokeWidth={2} fill="url(#reviewArea)" activeDot={{ r: 4 }} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartPanel>

          <ChartPanel title="Issues detected by severity" detail="Confirmed findings by priority">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityBreakdown} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.08)" strokeDasharray="3 5" />
                <XAxis dataKey="severity" axisLine={false} tickLine={false} tick={{ fill: '#888888', fontSize: 10 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#666666', fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" fill="#d8d8d8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartPanel>

          <ChartPanel title="AI review accuracy" detail="Accepted findings as a share of surfaced findings">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={aiAccuracy} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.08)" strokeDasharray="3 5" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#888888', fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis domain={[0, 100]} unit="%" axisLine={false} tickLine={false} tick={{ fill: '#666666', fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${Number(value).toFixed(0)}%`, 'Accuracy']} />
                <Line type="monotone" dataKey="accuracy" stroke="#6ee7b7" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartPanel>

          <ChartPanel title="Average review duration" detail="Elapsed time from review start to completion">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cycleTime} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.08)" strokeDasharray="3 5" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#888888', fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis unit="h" axisLine={false} tickLine={false} tick={{ fill: '#666666', fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value}h`, 'Cycle time']} />
                <Line type="monotone" dataKey="hours" stroke="#b0b0b0" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartPanel>
        </div>
      </div>
    </div>
  );
}
