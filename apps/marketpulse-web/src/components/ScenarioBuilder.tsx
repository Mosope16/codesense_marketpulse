import { useState } from 'react';
import { Play } from 'lucide-react';

export function ScenarioBuilder() {
  const [shock, setShock] = useState('-10');
  const [paths, setPaths] = useState('1000');
  const [horizon, setHorizon] = useState('30');
  const [running, setRunning] = useState(false);

  const runScenario = () => {
    setRunning(true);
    window.setTimeout(() => setRunning(false), 700);
  };

  return (
    <section className="market-card" aria-labelledby="scenario-heading">
      <div className="market-card-header"><h2 id="scenario-heading" className="text-sm font-semibold text-[#edf2f7]">Scenario Builder</h2></div>
      <form className="grid gap-3 p-3 sm:grid-cols-3" onSubmit={(event) => { event.preventDefault(); runScenario(); }}>
        <label className="field-label">Shock
          <select value={shock} onChange={(event) => setShock(event.target.value)} className="market-select mt-1 w-full">
            <option value="-10">Market −10%</option><option value="-20">Market −20%</option><option value="5">Rates +5%</option>
          </select>
        </label>
        <label className="field-label">Horizon (days)
          <input type="number" min="1" max="3650" value={horizon} onChange={(event) => setHorizon(event.target.value)} className="market-input mt-1 w-full" />
        </label>
        <label className="field-label">Simulation paths
          <input type="number" min="1" max="100000" value={paths} onChange={(event) => setPaths(event.target.value)} className="market-input mt-1 w-full" />
        </label>
        <button type="submit" disabled={running} className="primary-button sm:col-span-3">
          <Play className="h-3.5 w-3.5" aria-hidden="true" />{running ? 'Running…' : 'Run Scenario'}
        </button>
      </form>
    </section>
  );
}
