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
    <section className="rounded-xl border border-[#252d38] bg-[#10141a]">
      <div className="border-b border-[#252d38] px-4 py-3.5">
        <h2 className="text-[11px] font-semibold text-[#e1e6ed]">{title}</h2>
        <p className="mt-1 text-[9px] text-[#788595]">{detail}</p>
      </div>
      <div className="h-[225px] px-2 pb-3 pt-4">{children}</div>
    </section>
  );
}

const tooltipStyle = {
  backgroundColor: '#171d25',
  border: '1px solid #303a47',
  borderRadius: 8,
  color: '#e5eaf1',
  fontSize: 10,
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
      <div className="min-h-full bg-[#0b0d10] px-5 pb-10 pt-7 text-[#e9edf3] md:px-8">
        <div className="mx-auto max-w-[1500px]">
          <header className="mb-7">
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">Engineering intelligence / Trends</p>
            <h1 className="text-3xl font-semibold tracking-[-0.045em]">Review analytics</h1>
            <p className="mt-2 text-[12px] text-[#8692a1]">Metrics are shown only when the review analytics API supplies real data.</p>
          </header>
          <section className="rounded-xl border border-[#252d38] bg-[#10141a] p-6 md:p-8">
            <h2 className="text-sm font-semibold text-[#e1e6ed]">Analytics are not available yet</h2>
            <p className="mt-2 max-w-2xl text-[11px] leading-5 text-[#8793a1]">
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
    <div className="min-h-full bg-[#0b0d10] px-5 pb-10 pt-7 text-[#e9edf3] md:px-8">
      <div className="mx-auto max-w-[1500px]">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">Engineering intelligence / Trends</p>
            <h1 className="text-3xl font-semibold tracking-[-0.045em]">Review analytics</h1>
            <p className="mt-2 text-[12px] text-[#8692a1]">Measure the signal in your team’s AI-assisted code reviews.</p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="range-picker" className="sr-only">Analytics date range</label>
            <select
              id="range-picker"
              value={range}
              onChange={(event) => setRange(event.target.value)}
              className="h-9 rounded-lg border border-[#2b3440] bg-[#11161d] px-3 text-[10px] text-[#dce2e9] outline-none focus:border-indigo-300/50 focus:ring-1 focus:ring-indigo-300/20"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
            <button type="button" onClick={exportCsv} className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#343e4b] bg-[#171d25] px-3 text-[10px] font-medium text-[#d9e0e9] transition-colors hover:border-indigo-300/40 hover:bg-[#1d2430] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
              <Download className="h-3.5 w-3.5 text-indigo-200" aria-hidden="true" /> Export CSV
            </button>
          </div>
        </header>

        <section aria-label="Analytics summary" className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-[#252d38] bg-[#11161d] p-4">
            <div className="flex items-center justify-between text-[10px] text-[#8390a0]"><span>Total reviews</span><Sparkles className="h-3.5 w-3.5 text-indigo-200" aria-hidden="true" /></div>
            <p className="mt-4 font-mono text-2xl text-[#eef1f6]">{totalReviews}</p>
            <p className="mt-1 text-[9px] text-[#8390a0]">Selected date range</p>
          </div>
          <div className="rounded-xl border border-[#252d38] bg-[#11161d] p-4">
            <div className="flex items-center justify-between text-[10px] text-[#8390a0]"><span>Findings detected</span><ShieldAlert className="h-3.5 w-3.5 text-amber-200" aria-hidden="true" /></div>
            <p className="mt-4 font-mono text-2xl text-[#eef1f6]">{totalFindings}</p>
            <p className="mt-1 inline-flex items-center gap-1 text-[9px] text-[#8390a0]">{severityBreakdown[0]?.count ?? 0} critical findings</p>
          </div>
          <div className="rounded-xl border border-[#252d38] bg-[#11161d] p-4">
            <div className="flex items-center justify-between text-[10px] text-[#8390a0]"><span>AI accuracy</span><Sparkles className="h-3.5 w-3.5 text-indigo-200" aria-hidden="true" /></div>
            <p className="mt-4 font-mono text-2xl text-[#eef1f6]">{Math.round(averageAccuracy)}%</p>
            <p className="mt-1 text-[9px] text-[#8390a0]">Selected date range</p>
          </div>
          <div className="rounded-xl border border-[#252d38] bg-[#11161d] p-4">
            <div className="flex items-center justify-between text-[10px] text-[#8390a0]"><span>Avg. review duration</span><Clock3 className="h-3.5 w-3.5 text-sky-200" aria-hidden="true" /></div>
            <p className="mt-4 font-mono text-2xl text-[#eef1f6]">{averageHours.toFixed(0)}h</p>
            <p className="mt-1 text-[9px] text-[#8390a0]">Mean of returned data points</p>
          </div>
        </section>

        <div className="grid gap-4 xl:grid-cols-2">
          <ChartPanel title="Total reviews over time" detail={`Daily review volume · past ${range} days`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={reviewVolume} margin={{ top: 4, right: 12, left: -18, bottom: 0 }}>
                <defs><linearGradient id="reviewArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#9aa5ff" stopOpacity={0.24} /><stop offset="95%" stopColor="#9aa5ff" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="#252d38" strokeDasharray="3 5" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#778493', fontSize: 9 }} interval="preserveStartEnd" />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#687585', fontSize: 9 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="reviews" stroke="#a3aaff" strokeWidth={2} fill="url(#reviewArea)" activeDot={{ r: 4 }} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartPanel>

          <ChartPanel title="Issues detected by severity" detail="Confirmed findings by priority">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityBreakdown} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#252d38" strokeDasharray="3 5" />
                <XAxis dataKey="severity" axisLine={false} tickLine={false} tick={{ fill: '#8995a3', fontSize: 9 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#687585', fontSize: 9 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" fill="#a3aaff" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartPanel>

          <ChartPanel title="AI review accuracy" detail="Accepted findings as a share of surfaced findings">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={aiAccuracy} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#252d38" strokeDasharray="3 5" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#778493', fontSize: 9 }} interval="preserveStartEnd" />
                <YAxis domain={[0, 100]} unit="%" axisLine={false} tickLine={false} tick={{ fill: '#687585', fontSize: 9 }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${Number(value).toFixed(0)}%`, 'Accuracy']} />
                <Line type="monotone" dataKey="accuracy" stroke="#88d7aa" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartPanel>

          <ChartPanel title="Average review duration" detail="Elapsed time from review start to completion">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cycleTime} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#252d38" strokeDasharray="3 5" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#778493', fontSize: 9 }} interval="preserveStartEnd" />
                <YAxis unit="h" axisLine={false} tickLine={false} tick={{ fill: '#687585', fontSize: 9 }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value}h`, 'Cycle time']} />
                <Line type="monotone" dataKey="hours" stroke="#8acbe4" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartPanel>
        </div>
      </div>
    </div>
  );
}
