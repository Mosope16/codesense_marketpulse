import type { Quote } from '../types/market';

export function MarketTicker({ quotes }: { quotes: Quote[] }) {
  return (
    <div className="market-ticker flex items-center" aria-label="Market ticker">
      <div className="mx-auto flex min-w-max items-center gap-2 px-4 sm:px-7">
        <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
          Tape
        </span>
        {quotes.map((quote) => (
          <div
            key={quote.symbol}
            className="flex h-8 items-center gap-2.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3"
          >
            <span className="font-mono text-[11px] font-semibold tracking-[0.02em] text-white">
              {quote.symbol}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-white/75">
              ${quote.last.toFixed(2)}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                quote.changePercent >= 0
                  ? 'bg-emerald-500/10 text-emerald-300'
                  : 'bg-rose-500/10 text-rose-300'
              }`}
            >
              {quote.changePercent >= 0 ? '+' : ''}
              {quote.changePercent.toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
