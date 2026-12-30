import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import type { Position } from '../types/market';

export function PortfolioGrid({ positions }: { positions: Position[] }) {
  const [query, setQuery] = useState('');
  const [sortDescending, setSortDescending] = useState(true);

  const filtered = useMemo(() => {
    const normalized = positions.filter((position) =>
      position.symbol.toLowerCase().includes(query.toLowerCase())
    );
    return [...normalized].sort((a, b) => (sortDescending ? b.pnl - a.pnl : a.pnl - b.pnl));
  }, [positions, query, sortDescending]);

  return (
    <section className="market-card min-w-0" aria-labelledby="portfolio-heading">
      <div className="market-card-header">
        <div>
          <h2
            id="portfolio-heading"
            className="text-base font-medium tracking-[-0.02em] text-white"
          >
            Portfolio
          </h2>
          <p className="mt-0.5 font-mono text-[10.5px] text-[#9a9a9a]">
            {positions.length} open positions
          </p>
        </div>
        <div className="relative">
          <label htmlFor="portfolio-search" className="sr-only">
            Filter portfolio positions
          </label>
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40"
            aria-hidden="true"
          />
          <input
            id="portfolio-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter symbol…"
            className="market-input w-36 pl-8"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left">
          <thead>
            <tr className="border-b border-[var(--mp-border)] font-mono text-[10px] uppercase tracking-[0.1em] text-[#9a9a9a]">
              <th className="px-5 py-3 font-medium">Symbol</th>
              <th className="px-3 py-3 font-medium">Qty</th>
              <th className="px-3 py-3 font-medium">Avg cost</th>
              <th className="px-3 py-3 font-medium">Current</th>
              <th className="px-3 py-3 font-medium">
                <button
                  type="button"
                  onClick={() => setSortDescending((value) => !value)}
                  className="flex items-center gap-1 transition-colors hover:text-white"
                >
                  P&amp;L{' '}
                  {sortDescending ? (
                    <ArrowDown className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <ArrowUp className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              </th>
              <th className="px-3 py-3 font-medium">Trend</th>
              <th className="px-5 py-3 text-right font-medium">Day</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((position) => (
              <tr
                key={position.id}
                className="border-b border-white/[0.05] text-[12.5px] text-white transition-colors last:border-0 hover:bg-white/[0.025]"
              >
                <td className="px-5 py-3.5 font-mono font-semibold tracking-[0.02em]">
                  {position.symbol}
                </td>
                <td className="px-3 py-3.5 font-mono tabular-nums text-white/70">{position.qty}</td>
                <td className="px-3 py-3.5 font-mono tabular-nums text-white/70">
                  ${position.avgCost.toFixed(2)}
                </td>
                <td className="px-3 py-3.5 font-mono tabular-nums text-white">
                  ${position.currentPrice.toFixed(2)}
                </td>
                <td
                  className={`px-3 py-3.5 font-mono tabular-nums ${
                    position.pnl >= 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {position.pnl >= 0 ? '+' : '−'}${Math.abs(position.pnl).toFixed(2)}
                  <span className="ml-1.5 text-[10.5px] opacity-80">
                    {position.pnlPercent >= 0 ? '+' : ''}
                    {position.pnlPercent.toFixed(2)}%
                  </span>
                </td>
                <td className="px-3 py-3.5">
                  <div className="h-7 w-24">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={position.sparkline.map((value, index) => ({ index, value }))}
                      >
                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke={position.pnl >= 0 ? '#34d399' : '#fb7185'}
                          fill={
                            position.pnl >= 0 ? 'rgba(52,211,153,0.14)' : 'rgba(251,113,133,0.14)'
                          }
                          strokeWidth={1.5}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </td>
                <td
                  className={`px-5 py-3.5 text-right font-mono tabular-nums ${
                    position.dayChange >= 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {position.dayChange >= 0 ? '+' : ''}
                  {position.dayChange.toFixed(2)}%
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-xs text-[#9a9a9a]">
                  No positions match “{query}”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
