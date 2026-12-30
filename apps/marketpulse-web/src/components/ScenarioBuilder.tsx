import { useState } from 'react';
import { Play } from 'lucide-react';
import { runScenarioApi, type ScenarioPercentiles } from '../lib/marketpulseApi';
import type { Position } from '../types/market';

export function ScenarioBuilder({ positions = [] }: { positions?: Position[] }) {
  const [shock, setShock] = useState('-10');
  const [paths, setPaths] = useState('1000');
  const [horizon, setHorizon] = useState('30');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ScenarioPercentiles | null>(null);
  const [source, setSource] = useState<'api' | 'estimate' | null>(null);

  const runScenario = async () => {
    setRunning(true);
    const shockDecimal = Number(shock) / 100;
    try {
      const percentiles = await runScenarioApi({
        portfolio: positions.map((p) => ({ qty: p.qty, avg_cost: p.avgCost })),
        shocks: { equity: shockDecimal },
        paths: Number(paths),
        horizon_days: Number(horizon),
      });
      setResult(percentiles);
      setSource('api');
    } catch {
      const base = positions.reduce((sum, p) => sum + p.qty * p.avgCost, 0);
      const median = base * shockDecimal;
      setResult({ p5: median * 1.25, p50: median, p95: median * 0.75 });
      setSource('estimate');
    } finally {
      setRunning(false);
    }
  };

  const formatUsd = (value: number) =>
    `${value >= 0 ? '+' : '−'}$${Math.abs(value).toLocaleString('en-US', {
      maximumFractionDigits: 0,
    })}`;

  return (
    <section className="market-card" aria-labelledby="scenario-heading">
      <div className="market-card-header">
        <div>
          <h2 id="scenario-heading" className="text-base font-medium tracking-[-0.02em] text-white">
            Scenario Builder
          </h2>
          <p className="mt-0.5 font-mono text-[10.5px] text-[#9a9a9a]">
            Stress-test portfolio drawdown parameters
          </p>
        </div>
        {source && (
          <span className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#9a9a9a]">
            {source === 'api' ? 'API result' : 'Local estimate'}
          </span>
        )}
      </div>
      <form
        className="grid gap-3.5 p-5 sm:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault();
          void runScenario();
        }}
      >
        <label className="field-label">
          Market shock
          <select
            value={shock}
            onChange={(event) => setShock(event.target.value)}
            className="market-select mt-1.5 w-full"
          >
            <option value="-10">Market −10%</option>
            <option value="-20">Market −20%</option>
            <option value="5">Rates +5%</option>
          </select>
        </label>
        <label className="field-label">
          Horizon (days)
          <input
            type="number"
            min="1"
            max="3650"
            value={horizon}
            onChange={(event) => setHorizon(event.target.value)}
            className="market-input mt-1.5 w-full font-mono"
          />
        </label>
        <label className="field-label">
          Simulation paths
          <input
            type="number"
            min="1"
            max="100000"
            value={paths}
            onChange={(event) => setPaths(event.target.value)}
            className="market-input mt-1.5 w-full font-mono"
          />
        </label>
        <button type="submit" disabled={running} className="primary-button h-10 sm:col-span-3">
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          {running ? 'Running simulation…' : 'Run Scenario'}
        </button>
      </form>
      {result && (
        <div className="grid grid-cols-3 gap-px border-t border-[var(--mp-border)] bg-white/[0.06]">
          {[
            { label: 'P5 downside', value: result.p5 },
            { label: 'P50 median', value: result.p50 },
            { label: 'P95 upside', value: result.p95 },
          ].map((item) => (
            <div key={item.label} className="bg-[#080808] px-4 py-3">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#9a9a9a]">
                {item.label}
              </p>
              <p
                className={`mt-1 font-mono text-sm font-medium tabular-nums ${
                  item.value >= 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {formatUsd(item.value)}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
