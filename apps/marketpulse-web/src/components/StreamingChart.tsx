import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Candle } from '../types/market';

export function StreamingChart({ data, symbol }: { data: Candle[]; symbol: string }) {
  const [timeframe, setTimeframe] = useState('1D');
  const [showSma, setShowSma] = useState(true);

  const chartData = useMemo(() => data.map((candle, index) => {
    const window = data.slice(Math.max(0, index - 4), index + 1);
    return {
      ...candle,
      label: new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(new Date(candle.timestamp)),
      sma: window.reduce((sum, item) => sum + item.close, 0) / window.length,
      range: [candle.low, candle.high],
    };
  }), [data]);

  return (
    <section className="market-card min-w-0" aria-label={`${symbol} streaming chart`}>
      <div className="market-card-header">
        <div>
          <div className="flex items-baseline gap-2">
            <h2 className="text-sm font-semibold text-[#edf2f7]">{symbol}</h2>
            <span className="rounded border border-[#2b3542] px-1.5 py-0.5 text-[9px] text-[#95a2b1]">NASDAQ</span>
          </div>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#edf2f7]">
            ${data.at(-1)?.close.toFixed(2) ?? '0.00'}
          </p>
        </div>
        <div className="flex items-center gap-1">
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

      <div className="relative flex h-[280px] w-full px-2 pb-3 sm:h-[330px]">
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full opacity-20" viewBox="0 0 800 330" preserveAspectRatio="none">
          <path d="M0 260 C120 220 180 250 280 175 S430 220 520 120 S680 170 800 70" fill="none" stroke="#818cf8" strokeWidth="1" />
        </svg>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="#252c36" strokeDasharray="2 4" vertical={false} />
            <XAxis dataKey="label" stroke="#697785" tick={{ fill: '#7e8b99', fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={32} />
            <YAxis domain={['dataMin - 1', 'dataMax + 1']} orientation="right" stroke="#697785" tick={{ fill: '#7e8b99', fontSize: 10 }} tickLine={false} axisLine={false} width={52} />
            <Tooltip
              contentStyle={{ background: '#11151b', border: '1px solid #303946', borderRadius: 8, fontSize: 11 }}
              labelStyle={{ color: '#9aa6b3' }}
            />
            <Line type="monotone" dataKey="close" name="Close" stroke="#818cf8" strokeWidth={2} dot={false} activeDot={{ r: 3 }} />
            {showSma && <Line type="monotone" dataKey="sma" name="SMA 5" stroke="#f0b866" strokeWidth={1} dot={false} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center gap-4 border-t border-[#252c35] px-4 py-2 text-[10px] text-[#7d8996]">
        <button type="button" aria-pressed={showSma} onClick={() => setShowSma((value) => !value)} className="hover:text-[#d9e0e7]">SMA 5</button>
        <span>VWAP</span>
        <span>Bollinger</span>
      </div>
    </section>
  );
}
