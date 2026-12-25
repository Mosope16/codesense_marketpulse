import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import type { Position } from '../types/market';

export function PortfolioGrid({ positions }: { positions: Position[] }) {
  const [query, setQuery] = useState('');
  const [sortDescending, setSortDescending] = useState(true);

  const filtered = useMemo(() => {
    const normalized = positions.filter((position) => position.symbol.toLowerCase().includes(query.toLowerCase()));
    return [...normalized].sort((a, b) => sortDescending ? b.pnl - a.pnl : a.pnl - b.pnl);
  }, [positions, query, sortDescending]);

  return (
    <section className="market-card min-w-0" aria-labelledby="portfolio-heading">
      <div className="market-card-header">
        <div>
          <h2 id="portfolio-heading" className="text-sm font-semibold text-[#edf2f7]">Portfolio</h2>
          <p className="mt-1 text-[10px] text-[#7d8996]">{positions.length} positions</p>
        </div>
        <div className="relative">
          <label htmlFor="portfolio-search" className="sr-only">Filter portfolio positions</label>
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[#738194]" aria-hidden="true" />
          <input id="portfolio-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter…" className="market-input w-28 pl-7" />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left">
          <thead>
            <tr className="border-b border-[#252c35] text-[9px] uppercase tracking-[0.08em] text-[#738194]">
              <th className="px-4 py-2.5 font-medium">Symbol</th>
              <th className="px-3 py-2.5 font-medium">Qty</th>
              <th className="px-3 py-2.5 font-medium">Avg cost</th>
              <th className="px-3 py-2.5 font-medium">Current</th>
              <th className="px-3 py-2.5 font-medium">
                <button type="button" onClick={() => setSortDescending((value) => !value)} className="flex items-center gap-1 hover:text-[#cbd4de]">
                  P&L {sortDescending ? <ArrowDown className="h-3 w-3" aria-hidden="true" /> : <ArrowUp className="h-3 w-3" aria-hidden="true" />}
                </button>
              </th>
              <th className="px-3 py-2.5 font-medium">Trend</th>
              <th className="px-4 py-2.5 text-right font-medium">Day</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((position) => (
              <tr key={position.id} className="border-b border-[#202730] text-[11px] text-[#d7dee7] last:border-0">
                <td className="px-4 py-3 font-semibold">{position.symbol}</td>
                <td className="px-3 py-3 font-mono tabular-nums text-[#aab5c2]">{position.qty}</td>
                <td className="px-3 py-3 font-mono tabular-nums text-[#aab5c2]">${position.avgCost.toFixed(2)}</td>
                <td className="px-3 py-3 font-mono tabular-nums">${position.currentPrice.toFixed(2)}</td>
                <td className={`px-3 py-3 font-mono tabular-nums ${position.pnl >= 0 ? 'text-[#54cfa2]' : 'text-[#e66a73]'}`}>
                  {position.pnl >= 0 ? '+' : '−'}${Math.abs(position.pnl).toFixed(2)}
                  <span className="ml-1 text-[9px]">{position.pnlPercent >= 0 ? '+' : ''}{position.pnlPercent.toFixed(2)}%</span>
                </td>
                <td className="px-3 py-3">
                  <div className="h-7 w-20">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={position.sparkline.map((value, index) => ({ index, value }))}>
                        <Area type="monotone" dataKey="value" stroke={position.pnl >= 0 ? '#54cfa2' : '#e66a73'} fill={position.pnl >= 0 ? '#54cfa222' : '#e66a7322'} strokeWidth={1.5} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </td>
                <td className={`px-4 py-3 text-right font-mono tabular-nums ${position.dayChange >= 0 ? 'text-[#54cfa2]' : 'text-[#e66a73]'}`}>
                  {position.dayChange >= 0 ? '+' : ''}{position.dayChange.toFixed(2)}%
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-[11px] text-[#7d8996]">No positions match “{query}”.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
