import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchMarketHistory } from '../lib/marketpulseApi';
import type { Candle } from '../types/market';

const intervalMap: Record<string, '1m' | '5m' | '1h' | '1d'> = {
  '1m': '1m',
  '5m': '5m',
  '1H': '1h',
  '1D': '1d',
};

export function StreamingChart({ data, symbol }: { data: Candle[]; symbol: string }) {
  const [timeframe, setTimeframe] = useState('1D');
  const [showSma, setShowSma] = useState(true);
  const [history, setHistory] = useState<Candle[] | null>(null);

  useEffect(() => {
    let active = true;
    const interval = intervalMap[timeframe] ?? '1d';
    fetchMarketHistory(symbol, interval).then(
      (rows) => {
        if (active) setHistory(rows.length > 0 ? rows : null);
      },
      () => {
        if (active) setHistory(null);
      }
    );
    return () => {
      active = false;
    };
  }, [symbol, timeframe]);

  const series = history ?? data;

  const chartData = useMemo(
    () =>
      series.map((candle, index) => {
        const window = series.slice(Math.max(0, index - 4), index + 1);
        return {
          ...candle,
          label: new Intl.DateTimeFormat('en-US', {
            hour: '2-digit',
            minute: '2-digit',
          }).format(new Date(candle.timestamp)),
          sma: window.reduce((sum, item) => sum + item.close, 0) / window.length,
          range: [candle.low, candle.high],
        };
      }),
    [series]
  );

  const firstClose = series[0]?.close ?? 0;
  const lastClose = series.at(-1)?.close ?? 0;
  const delta = lastClose - firstClose;
  const deltaPct = firstClose > 0 ? (delta / firstClose) * 100 : 0;

  return (
    <section className="market-card min-w-0" aria-label={`${symbol} streaming chart`}>
      <div className="market-card-header">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-medium tracking-[-0.02em] text-white">{symbol}</h2>
            <span className="rounded border border-white/15 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#9a9a9a]">
              NASDAQ
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2.5">
            <p className="font-mono text-2xl font-medium tabular-nums tracking-[-0.02em] text-white">
              ${lastClose.toFixed(2)}
            </p>
            <span
              className={`font-mono text-xs tabular-nums ${
                delta >= 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {delta >= 0 ? '+' : '−'}${Math.abs(delta).toFixed(2)} ({deltaPct >= 0 ? '+' : ''}
              {deltaPct.toFixed(2)}%)
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-black/60 p-1">
          {['1m', '5m', '1H', '1D'].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setTimeframe(option)}
              aria-pressed={timeframe === option}
              className={`timeframe-button ${timeframe === option ? 'timeframe-button-active' : ''}`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="relative flex h-[300px] w-full px-3 pb-3 pt-2 sm:h-[350px]">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.06]"
          viewBox="0 0 800 330"
          preserveAspectRatio="none"
        >
          <path
            d="M0 260 C120 220 180 250 280 175 S430 220 520 120 S680 170 800 70"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1"
          />
        </svg>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="mp-close-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--mp-chart-line)" stopOpacity={0.14} />
                <stop offset="100%" stopColor="var(--mp-chart-line)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--mp-chart-grid)" strokeDasharray="2 5" vertical={false} />
            <XAxis
              dataKey="label"
              stroke="var(--mp-border-strong)"
              tick={{ fill: 'var(--mp-muted)', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              minTickGap={32}
            />
            <YAxis
              domain={['dataMin - 1', 'dataMax + 1']}
              orientation="right"
              stroke="var(--mp-border-strong)"
              tick={{ fill: 'var(--mp-muted)', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={56}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--mp-surface)',
                border: '1px solid var(--mp-border-strong)',
                borderRadius: 10,
                fontSize: 11,
                color: 'var(--mp-text)',
              }}
              labelStyle={{ color: 'var(--mp-muted)' }}
            />
            <Area
              type="monotone"
              dataKey="close"
              name="Close"
              stroke="var(--mp-chart-line)"
              strokeWidth={1.75}
              fill="url(#mp-close-fill)"
              dot={false}
              activeDot={{
                r: 3.5,
                fill: 'var(--mp-chart-line)',
                stroke: 'var(--mp-bg)',
                strokeWidth: 2,
              }}
            />
            {showSma && (
              <Line
                type="monotone"
                dataKey="sma"
                name="SMA 5"
                stroke="var(--mp-muted)"
                strokeWidth={1.2}
                strokeDasharray="3 3"
                dot={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center gap-4 border-t border-[var(--mp-border)] px-5 py-2.5 font-mono text-[10.5px] text-[#9a9a9a]">
        <button
          type="button"
          aria-pressed={showSma}
          onClick={() => setShowSma((value) => !value)}
          className={`transition-colors hover:text-white ${showSma ? 'text-white' : 'text-white/45'}`}
        >
          {showSma ? '●' : '○'} SMA 5
        </button>
        <span className="text-white/35">VWAP</span>
        <span className="text-white/35">Bollinger</span>
      </div>
    </section>
  );
}
