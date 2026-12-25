import { useMemo, useState } from 'react';
import { ChevronDown, ExternalLink, Sparkles, X } from 'lucide-react';
import type { Insight } from '../types/market';

export function InsightFeed({ insights }: { insights: Insight[] }) {
  const [filter, setFilter] = useState('all');
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string[]>([]);

  const visible = useMemo(() => insights.filter((insight) =>
    !dismissed.includes(insight.id) && (filter === 'all' || insight.type === filter)
  ), [insights, dismissed, filter]);

  return (
    <section className="market-card min-h-0" aria-labelledby="insight-heading">
      <div className="market-card-header">
        <div>
          <h2 id="insight-heading" className="text-sm font-semibold text-[#edf2f7]">AI Insights</h2>
          <p className="mt-1 text-[10px] text-[#7d8996]">{visible.length} active signals</p>
        </div>
        <label className="sr-only" htmlFor="insight-filter">Filter insights</label>
        <select id="insight-filter" value={filter} onChange={(event) => setFilter(event.target.value)} className="market-select">
          <option value="all">All types</option>
          <option value="news">News</option>
          <option value="anomaly">Anomaly</option>
          <option value="narrative">Narrative</option>
          <option value="earnings">Earnings</option>
        </select>
      </div>

      <div className="space-y-2 p-3">
        {visible.map((insight) => {
          const isExpanded = expanded.includes(insight.id);
          return (
            <article key={insight.id} className="rounded-lg border border-[#29323d] bg-[#12171d] p-3">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-indigo-300/20 bg-indigo-400/10 text-indigo-200">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[8px] uppercase tracking-[0.12em] text-[#8794a3]">{insight.type}</span>
                      <h3 className="mt-0.5 text-[12px] font-semibold text-[#dde4ec]">{insight.title}</h3>
                    </div>
                    <button type="button" aria-label={`Dismiss ${insight.title}`} onClick={() => setDismissed((current) => [...current, insight.id])} className="icon-button"><X className="h-3.5 w-3.5" aria-hidden="true" /></button>
                  </div>
                  <p className="mt-2 text-[10px] leading-5 text-[#98a5b3]">{insight.summary}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-mono text-[9px] tabular-nums text-[#8794a3]">{Math.round(insight.confidence * 100)}% confidence</span>
                    {insight.evidence.length > 0 && (
                      <button type="button" aria-expanded={isExpanded} onClick={() => setExpanded((current) => isExpanded ? current.filter((id) => id !== insight.id) : [...current, insight.id])} className="flex items-center gap-1 text-[9px] text-indigo-200 hover:text-indigo-100">
                        Evidence <ChevronDown className={`h-3 w-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {isExpanded && (
                    <div className="mt-2 space-y-1 border-t border-[#252c35] pt-2">
                      {insight.evidence.map((evidence) => (
                        <a key={evidence.url} href={evidence.url} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded px-1 py-1 text-[9px] text-[#aeb9c5] hover:bg-[#192028] hover:text-white">
                          <span className="truncate">{evidence.title}</span><ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
        {visible.length === 0 && <div className="py-12 text-center text-[11px] text-[#7d8996]">No insights match this view.</div>}
      </div>
    </section>
  );
}
