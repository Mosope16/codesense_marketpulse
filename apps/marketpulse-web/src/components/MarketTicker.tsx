import type { Quote } from '../types/market';

export function MarketTicker({ quotes }: { quotes: Quote[] }) {
  return (
    <div className="market-ticker" aria-label="Market ticker">
      <div className="flex min-w-max items-center gap-2 px-3">
        {quotes.map((quote) => (
          <div key={quote.symbol} className="flex h-8 items-center gap-2 rounded-md border border-[#252d38] bg-[#10141a] px-2.5">
            <span className="text-[10px] font-semibold text-[#dce3ea]">{quote.symbol}</span>
            <span className="font-mono text-[10px] tabular-nums text-[#b6c0cb]">${quote.last.toFixed(2)}</span>
            <span className={`rounded px-1.5 py-0.5 font-mono text-[8px] tabular-nums ${quote.changePercent >= 0 ? 'bg-[#55cfa214] text-[#61d7ab]' : 'bg-[#e66a7314] text-[#ee7b82]'}`}>
              {quote.changePercent >= 0 ? '+' : ''}{quote.changePercent.toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
