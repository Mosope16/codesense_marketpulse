import { useMemo, useState } from 'react';
import { ChevronDown, ExternalLink, Sparkles, X } from 'lucide-react';
import type { Insight } from '../types/market';

export function InsightFeed({ insights }: { insights: Insight[] }) {
  const [filter, setFilter] = useState('all');
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string[]>([]);

  const visible = useMemo(
    () =>
      insights.filter(
        (insight) =>
          !dismissed.includes(insight.id) && (filter === 'all' || insight.type === filter)
      ),
    [insights, dismissed, filter]
  );

  return (
    <section className="market-card min-h-0" aria-labelledby="insight-heading">
      <div className="market-card-header">
        <div>
          <h2 id="insight-heading" className="text-base font-medium tracking-[-0.02em] text-white">
            AI Insights
          </h2>
          <p className="mt-0.5 font-mono text-[10.5px] text-[#9a9a9a]">
            {visible.length} active signals
          </p>
        </div>
        <label className="sr-only" htmlFor="insight-filter">
          Filter insights
        </label>
        <select
          id="insight-filter"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="market-select"
        >
          <option value="all">All types</option>
          <option value="news">News</option>
          <option value="anomaly">Anomaly</option>
          <option value="narrative">Narrative</option>
          <option value="earnings">Earnings</option>
        </select>
      </div>

      <div className="space-y-2.5 p-3.5">
        {visible.map((insight) => {
          const isExpanded = expanded.includes(insight.id);
          return (
            <article
              key={insight.id}
              className="rounded-xl border border-white/[0.08] bg-[#050505] p-4 transition-colors hover:border-white/[0.16]"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#9a9a9a]">
                        {insight.type}
                      </span>
                      <h3 className="mt-0.5 text-[13px] font-medium leading-snug text-white">
                        {insight.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      aria-label={`Dismiss ${insight.title}`}
                      onClick={() => setDismissed((current) => [...current, insight.id])}
                      className="icon-button -mr-1 -mt-1 h-7 w-7"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-[#9a9a9a]">{insight.summary}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] tabular-nums text-white/80">
                      {Math.round(insight.confidence * 100)}% confidence
                    </span>
                    {insight.evidence.length > 0 && (
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpanded((current) =>
                            isExpanded
                              ? current.filter((id) => id !== insight.id)
                              : [...current, insight.id]
                          )
                        }
                        className="flex items-center gap-1 text-[11px] font-medium text-white/80 hover:text-white"
                      >
                        Evidence
                        <ChevronDown
                          className={`h-3 w-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>
                  {isExpanded && (
                    <div className="mt-2.5 space-y-1 border-t border-white/[0.08] pt-2.5">
                      {insight.evidence.map((evidence) => (
                        <a
                          key={evidence.url}
                          href={evidence.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between rounded-md px-2 py-1.5 text-[11px] text-white/75 transition-colors hover:bg-white/[0.05] hover:text-white"
                        >
                          <span className="truncate">{evidence.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
        {visible.length === 0 && (
          <div className="py-12 text-center text-xs text-[#9a9a9a]">
            No insights match this view.
          </div>
        )}
      </div>
    </section>
  );
}
