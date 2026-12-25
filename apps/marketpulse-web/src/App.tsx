import { useMemo, useState } from 'react';
import { Activity, Bell, ChevronRight, LayoutDashboard, PieChart, Settings, SlidersHorizontal, Sparkles } from 'lucide-react';
import { AlertPanel } from './components/AlertPanel';
import { InsightFeed } from './components/InsightFeed';
import { MarketTicker } from './components/MarketTicker';
import { PortfolioGrid } from './components/PortfolioGrid';
import { ScenarioBuilder } from './components/ScenarioBuilder';
import { StreamingChart } from './components/StreamingChart';
import { ThemeToggle } from './components/ThemeToggle';
import { usePortfolioWebSocket } from './hooks/usePortfolioWebSocket';
import type { Candle, Insight, Position, Quote } from './types/market';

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
  { id: '1', symbol: 'AAPL', qty: 120, avgCost: 168.40, currentPrice: 191.74, marketValue: 23008.8, pnl: 2800.8, pnlPercent: 13.86, dayChange: 1.15, sparkline: [168, 172, 170, 178, 181, 188, 192] },
  { id: '2', symbol: 'NVDA', qty: 80, avgCost: 121.20, currentPrice: 138.94, marketValue: 11115.2, pnl: 1419.2, pnlPercent: 14.63, dayChange: 2.84, sparkline: [118, 122, 125, 121, 130, 134, 139] },
  { id: '3', symbol: 'MSFT', qty: 35, avgCost: 452.10, currentPrice: 447.24, marketValue: 15653.4, pnl: -170.1, pnlPercent: -1.08, dayChange: -0.32, sparkline: [454, 451, 449, 453, 450, 449, 447] },
];

const mockInsights: Insight[] = [
  { id: '1', type: 'news', title: 'AAPL supply-chain narrative strengthening', summary: 'Recent reports indicate improved component availability across the second-half production cycle.', confidence: 0.86, evidence: [{ title: 'Supply chain update', url: 'https://example.com/aapl-supply-chain' }] },
  { id: '2', type: 'anomaly', title: 'NVDA volume expansion', summary: 'Trading volume is 3.2× the 20-day average, with momentum concentrated in the final 30 minutes.', confidence: 0.92, evidence: [{ title: 'Volume telemetry', url: 'https://example.com/nvda-volume' }] },
];

const navItems = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Portfolio', icon: PieChart },
  { label: 'Markets', icon: Activity },
  { label: 'Scenarios', icon: SlidersHorizontal },
  { label: 'Insights', icon: Sparkles },
];

export default function App() {
  const [activeNav, setActiveNav] = useState('Overview');
  const [rightTab, setRightTab] = useState<'insights' | 'alerts'>('insights');
  const live = usePortfolioWebSocket();

  const quotes = useMemo(() => mockQuotes.map((quote) => live.quotes[quote.symbol] ?? quote), [live.quotes]);

  return (
    <div className="min-h-screen bg-[#0b0d10] text-[#dfe5ec]">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[210px] flex-col border-r border-[#202731] bg-[#0e1116] lg:flex">
        <div className="flex h-[58px] items-center gap-2.5 border-b border-[#202731] px-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#34414f] bg-[#171e26] text-[#91a8ff]"><Activity className="h-4 w-4" aria-hidden="true" /></div>
          <div><p className="text-[13px] font-semibold">MarketPulse</p><p className="text-[8px] uppercase tracking-[0.16em] text-[#758293]">Live intelligence</p></div>
        </div>
        <nav aria-label="Main navigation" className="flex-1 space-y-1 px-2 py-4">
          {navItems.map(({ label, icon: Icon }) => (
            <button key={label} type="button" aria-current={activeNav === label ? 'page' : undefined} onClick={() => setActiveNav(label)} className={`sidebar-button ${activeNav === label ? 'sidebar-button-active' : ''}`}>
              <Icon className="h-4 w-4" aria-hidden="true" /><span>{label}</span>
            </button>
          ))}
        </nav>
        <button type="button" className="sidebar-button mx-2 mb-3"><Settings className="h-4 w-4" aria-hidden="true" /><span>Settings</span></button>
      </aside>

      <div className="lg:pl-[210px]">
        <header className="sticky top-0 z-20 flex h-[58px] items-center justify-between border-b border-[#202731] bg-[#0b0d10]/95 px-4 backdrop-blur sm:px-5">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[10px]"><span className="text-[#74808f]">Portfolio</span><ChevronRight className="h-3 w-3 text-[#4d5865]" aria-hidden="true" /><span className="text-[#d4dae3]">{activeNav}</span></nav>
          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[9px] ${live.connectionState === 'connected' ? 'border-[#315848] text-[#66cca7]' : 'border-[#4a4030] text-[#d2a960]'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${live.connectionState === 'connected' ? 'bg-[#55cfa2]' : 'bg-[#d2a960]'}`} />{live.connectionState === 'connected' ? 'Live' : live.connectionState}
            </div>
            <button type="button" aria-label="Notifications" className="icon-button"><Bell className="h-4 w-4" aria-hidden="true" /></button>
            <ThemeToggle />
          </div>
        </header>

        <MarketTicker quotes={quotes} />

        <main id="main-content" className="grid gap-3 p-3 xl:grid-cols-[minmax(0,1fr)_330px]">
          <div className="min-w-0 space-y-3">
            <StreamingChart data={chartData} symbol="AAPL" />
            <PortfolioGrid positions={mockPositions} />
            <ScenarioBuilder />
          </div>

          <aside className="min-w-0 space-y-3">
            <div className="flex rounded-lg border border-[#252d38] bg-[#10141a] p-1">
              <button type="button" aria-pressed={rightTab === 'insights'} onClick={() => setRightTab('insights')} className={`tab-button ${rightTab === 'insights' ? 'tab-button-active' : ''}`}>Insights</button>
              <button type="button" aria-pressed={rightTab === 'alerts'} onClick={() => setRightTab('alerts')} className={`tab-button ${rightTab === 'alerts' ? 'tab-button-active' : ''}`}>Alerts</button>
            </div>
            {rightTab === 'insights' ? <InsightFeed insights={[...live.insights, ...mockInsights]} /> : <AlertPanel />}
          </aside>
        </main>
      </div>
    </div>
  );
}
