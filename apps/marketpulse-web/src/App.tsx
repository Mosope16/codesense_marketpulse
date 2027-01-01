import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Bell,
  LayoutDashboard,
  PieChart,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { AlertPanel } from './components/AlertPanel';
import { InsightFeed } from './components/InsightFeed';
import { MarketTicker } from './components/MarketTicker';
import { PortfolioGrid } from './components/PortfolioGrid';
import { ScenarioBuilder } from './components/ScenarioBuilder';
import { StreamingChart } from './components/StreamingChart';
import { ThemeToggle } from './components/ThemeToggle';
import { usePortfolioWebSocket } from './hooks/usePortfolioWebSocket';
import { fetchInsights, fetchPortfolio, fetchQuotes } from './lib/marketpulseApi';
import type { Candle, Insight, Position, Quote } from './types/market';

const HERO_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260818_072341_50851634-bbc3-4c33-9acc-7647d4db44aa.mp4';

const chartData: Candle[] = Array.from({ length: 36 }, (_, index) => {
  const close = 191.2 + Math.sin(index / 3) * 1.8 + index * 0.055;
  return {
    timestamp: new Date(Date.now() - (35 - index) * 60_000).toISOString(),
    open: close - 0.45,
    high: close + 0.75,
    low: close - 0.82,
    close,
    volume: 700000 + (index % 7) * 85000,
  };
});

const mockQuotes: Quote[] = [
  { symbol: 'AAPL', bid: 191.72, ask: 191.76, last: 191.74, change: 2.18, changePercent: 1.15 },
  { symbol: 'MSFT', bid: 447.21, ask: 447.28, last: 447.24, change: -1.42, changePercent: -0.32 },
  { symbol: 'NVDA', bid: 138.92, ask: 138.96, last: 138.94, change: 3.84, changePercent: 2.84 },
  { symbol: 'SPY', bid: 602.12, ask: 602.18, last: 602.15, change: 1.27, changePercent: 0.21 },
];

const mockPositions: Position[] = [
  {
    id: '1',
    symbol: 'AAPL',
    qty: 120,
    avgCost: 168.4,
    currentPrice: 191.74,
    marketValue: 23008.8,
    pnl: 2800.8,
    pnlPercent: 13.86,
    dayChange: 1.15,
    sparkline: [168, 172, 170, 178, 181, 188, 192],
  },
  {
    id: '2',
    symbol: 'NVDA',
    qty: 80,
    avgCost: 121.2,
    currentPrice: 138.94,
    marketValue: 11115.2,
    pnl: 1419.2,
    pnlPercent: 14.63,
    dayChange: 2.84,
    sparkline: [118, 122, 125, 121, 130, 134, 139],
  },
  {
    id: '3',
    symbol: 'MSFT',
    qty: 35,
    avgCost: 452.1,
    currentPrice: 447.24,
    marketValue: 15653.4,
    pnl: -170.1,
    pnlPercent: -1.08,
    dayChange: -0.32,
    sparkline: [454, 451, 449, 453, 450, 449, 447],
  },
];

const mockInsights: Insight[] = [
  {
    id: '1',
    type: 'news',
    title: 'AAPL supply-chain narrative strengthening',
    summary:
      'Recent reports indicate improved component availability across the second-half production cycle.',
    confidence: 0.86,
    evidence: [{ title: 'Supply chain update', url: 'https://example.com/aapl-supply-chain' }],
  },
  {
    id: '2',
    type: 'anomaly',
    title: 'NVDA volume expansion',
    summary:
      'Trading volume is 3.2× the 20-day average, with momentum concentrated in the final 30 minutes.',
    confidence: 0.92,
    evidence: [{ title: 'Volume telemetry', url: 'https://example.com/nvda-volume' }],
  },
];

const navItems = [
  { label: 'Overview', icon: LayoutDashboard, href: '#main-content' },
  { label: 'Portfolio', icon: PieChart, href: '#portfolio-heading' },
  { label: 'Markets', icon: Activity, href: '#markets-panel' },
  { label: 'Scenarios', icon: SlidersHorizontal, href: '#scenario-heading' },
  { label: 'Insights', icon: Sparkles, href: '#right-rail' },
];

export default function App() {
  const [activeNav, setActiveNav] = useState('Overview');
  const [rightTab, setRightTab] = useState<'insights' | 'alerts'>('insights');
  const [positions, setPositions] = useState<Position[]>(mockPositions);
  const [apiQuotes, setApiQuotes] = useState<Quote[]>([]);
  const [apiInsights, setApiInsights] = useState<Insight[]>([]);
  const [usingLiveApi, setUsingLiveApi] = useState(false);
  const live = usePortfolioWebSocket();

  useEffect(() => {
    let active = true;
    const symbols = mockQuotes.map((q) => q.symbol);
    const hasToken = Boolean(localStorage.getItem('marketpulse_access_token'));

    const requests: Array<Promise<unknown>> = [fetchQuotes(symbols)];
    if (hasToken) {
      requests.push(fetchPortfolio(), fetchInsights());
    }

    void Promise.allSettled(requests).then(([quotesRes, portfolioRes, insightsRes]) => {
      if (!active) return;
      let loadedAny = false;
      if (
        quotesRes.status === 'fulfilled' &&
        Array.isArray(quotesRes.value) &&
        quotesRes.value.length > 0
      ) {
        setApiQuotes(quotesRes.value as Quote[]);
        loadedAny = true;
      }
      if (
        portfolioRes?.status === 'fulfilled' &&
        Array.isArray(portfolioRes.value) &&
        portfolioRes.value.length > 0
      ) {
        setPositions(portfolioRes.value as Position[]);
        loadedAny = true;
      }
      if (
        insightsRes?.status === 'fulfilled' &&
        Array.isArray(insightsRes.value) &&
        insightsRes.value.length > 0
      ) {
        setApiInsights(insightsRes.value as Insight[]);
        loadedAny = true;
      }
      setUsingLiveApi(loadedAny);
    });
    return () => {
      active = false;
    };
  }, []);

  const quotes = useMemo(() => {
    const baseQuotes = apiQuotes.length > 0 ? apiQuotes : mockQuotes;
    return baseQuotes.map((quote) => live.quotes[quote.symbol] ?? quote);
  }, [apiQuotes, live.quotes]);

  const summary = useMemo(() => {
    const totalValue = positions.reduce((sum, p) => sum + p.marketValue, 0);
    const totalPnl = positions.reduce((sum, p) => sum + p.pnl, 0);
    const totalCost = totalValue - totalPnl;
    const totalPnlPercent = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;
    return { totalValue, totalPnl, totalPnlPercent };
  }, [positions]);

  const allInsights = useMemo(
    () => [...live.insights, ...(apiInsights.length > 0 ? apiInsights : mockInsights)],
    [apiInsights, live.insights]
  );

  return (
    <div className="relative min-h-screen bg-[var(--mp-bg)] text-[var(--mp-text)]">
      <div className="mp-grain" aria-hidden="true" />
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--mp-border)] bg-black/80 px-4 backdrop-blur-xl sm:px-7">
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 text-[15px] font-semibold tracking-[-0.03em] text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white">
            <Activity className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>
            Market<span className="font-normal text-[#9a9a9a]">Pulse</span>
          </span>
        </a>

        <nav aria-label="Primary navigation" className="hidden items-center gap-2 lg:flex">
          {navItems.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              onClick={() => {
                setActiveNav(label);
                if (label === 'Insights') setRightTab('insights');
              }}
              aria-current={activeNav === label ? 'page' : undefined}
              className={`mp-nav-pill ${activeNav === label ? 'mp-nav-pill-active' : ''}`}
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] sm:flex ${
              live.connectionState === 'connected'
                ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300'
                : 'border-white/15 bg-white/[0.04] text-[#9a9a9a]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                live.connectionState === 'connected' ? 'bg-emerald-400' : 'bg-amber-300'
              }`}
            />
            {live.connectionState === 'connected' ? 'Live' : live.connectionState}
          </div>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => {
              setRightTab('alerts');
              document.getElementById('right-rail')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="mp-btn mp-btn-solid"
          >
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Alerts</span>
          </button>
        </div>
      </header>

      <MarketTicker quotes={quotes} />

      {/* Cinematic monochrome hero masthead */}
      <section
        id="top"
        className="relative overflow-hidden border-b border-[var(--mp-border)] bg-black px-5 pb-10 pt-12 sm:px-8 sm:pb-12 sm:pt-16"
      >
        <video
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
          src={HERO_VIDEO_URL}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(0,0,0,0.2)_0%,rgba(0,0,0,0.88)_70%,#000_100%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black to-transparent"
        />

        <div className="relative z-10 mx-auto max-w-[1440px]">
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div
                className="mp-appear mb-5 inline-flex items-center gap-2 rounded-md bg-gradient-to-r from-[#5a5a5a] via-[#222222] to-[#0a0a0a] px-3.5 py-2 text-[12px] text-[#f2f2f2]"
                style={{ '--d': '0.06s' } as React.CSSProperties}
              >
                <Sparkles className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                {usingLiveApi ? 'Live API Connected' : 'Live Portfolio Intelligence · Demo Data'}
              </div>
              <h1 className="text-[clamp(2.25rem,4.5vw,3.6rem)] font-medium leading-[1.06] tracking-[-0.045em] text-white">
                <span className="mp-mask-line">
                  <span style={{ '--d': '0.16s' } as React.CSSProperties}>
                    Real-time{' '}
                    <em className="font-display-serif text-[1.12em] text-[#9a9a9a]">
                      market intelligence
                    </em>
                  </span>
                </span>
                <span className="mp-mask-line">
                  <span style={{ '--d': '0.28s' } as React.CSSProperties}>
                    in one calm terminal.
                  </span>
                </span>
              </h1>
              <p
                className="mp-appear mt-4 max-w-lg text-[15px] leading-relaxed text-[#9a9a9a]"
                style={{ '--d': '0.38s' } as React.CSSProperties}
              >
                Stream live equity quotes, stress-test allocations, and surface high-conviction
                anomalies without the visual noise.
              </p>
              <div
                className="mp-appear mt-6 flex flex-wrap items-center gap-2.5"
                style={{ '--d': '0.48s' } as React.CSSProperties}
              >
                <a href="#main-content" className="mp-btn mp-btn-solid h-10 px-4">
                  Open Terminal
                </a>
                <a href="#scenario-heading" className="mp-btn mp-btn-ghost h-10 px-4">
                  Run Scenario
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div
              className="mp-appear grid w-full grid-cols-1 gap-px overflow-hidden rounded-xl border border-white/[0.1] bg-white/[0.08] sm:grid-cols-3 lg:w-auto lg:min-w-[520px]"
              style={{ '--d': '0.56s' } as React.CSSProperties}
            >
              <div className="bg-black/85 px-5 py-4 backdrop-blur-md">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9a9a9a]">
                  Portfolio Equity
                </p>
                <p className="mt-1.5 font-mono text-xl font-medium tabular-nums text-white">
                  ${summary.totalValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </p>
              </div>
              <div className="bg-black/85 px-5 py-4 backdrop-blur-md">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9a9a9a]">
                  Unrealized P&amp;L
                </p>
                <p
                  className={`mt-1.5 font-mono text-xl font-medium tabular-nums ${
                    summary.totalPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {summary.totalPnl >= 0 ? '+' : '−'}$
                  {Math.abs(summary.totalPnl).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                  <span className="ml-1.5 text-xs opacity-80">
                    ({summary.totalPnlPercent >= 0 ? '+' : ''}
                    {summary.totalPnlPercent.toFixed(1)}%)
                  </span>
                </p>
              </div>
              <div className="bg-black/85 px-5 py-4 backdrop-blur-md">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9a9a9a]">
                  Active Signals
                </p>
                <p className="mt-1.5 font-mono text-xl font-medium tabular-nums text-white">
                  {String(allInsights.length).padStart(2, '0')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main terminal workspace */}
      <main
        id="main-content"
        className="mx-auto grid max-w-[1440px] gap-4 px-4 py-6 sm:px-8 xl:grid-cols-[minmax(0,1fr)_360px]"
      >
        <div id="markets-panel" className="min-w-0 space-y-4">
          <StreamingChart data={chartData} symbol="AAPL" />
          <PortfolioGrid positions={positions} />
          <ScenarioBuilder positions={positions} />
        </div>

        <aside id="right-rail" className="min-w-0 space-y-4">
          <div className="flex rounded-xl border border-[var(--mp-border)] bg-[#0a0a0a] p-1">
            <button
              type="button"
              aria-pressed={rightTab === 'insights'}
              onClick={() => setRightTab('insights')}
              className={`tab-button ${rightTab === 'insights' ? 'tab-button-active' : ''}`}
            >
              Insights ({allInsights.length})
            </button>
            <button
              type="button"
              aria-pressed={rightTab === 'alerts'}
              onClick={() => setRightTab('alerts')}
              className={`tab-button ${rightTab === 'alerts' ? 'tab-button-active' : ''}`}
            >
              Alerts
            </button>
          </div>
          {rightTab === 'insights' ? <InsightFeed insights={allInsights} /> : <AlertPanel />}
        </aside>
      </main>
    </div>
  );
}
