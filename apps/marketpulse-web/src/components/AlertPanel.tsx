import { useState } from 'react';
import { BellPlus, Trash2 } from 'lucide-react';

export function AlertPanel() {
  const [rule, setRule] = useState('price_change > 5%');
  const [channel, setChannel] = useState('WebSocket');
  const [cooldown, setCooldown] = useState('300');
  const [rules, setRules] = useState<Array<{ id: number; rule: string; channel: string }>>([]);

  const addRule = () => {
    setRules((current) => [...current, { id: Date.now(), rule, channel }]);
  };

  return (
    <section className="market-card" aria-labelledby="alerts-heading">
      <div className="market-card-header"><h2 id="alerts-heading" className="text-sm font-semibold text-[#edf2f7]">Alert Rules</h2></div>
      <div className="space-y-3 p-3">
        <label className="field-label">Condition
          <input value={rule} onChange={(event) => setRule(event.target.value)} className="market-input mt-1 w-full font-mono" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="field-label">Channel
            <select value={channel} onChange={(event) => setChannel(event.target.value)} className="market-select mt-1 w-full">
              <option>WebSocket</option><option>Email</option><option>Webhook</option>
            </select>
          </label>
          <label className="field-label">Cooldown (seconds)
            <input type="number" min="0" value={cooldown} onChange={(event) => setCooldown(event.target.value)} className="market-input mt-1 w-full" />
          </label>
        </div>
        <button type="button" onClick={addRule} className="secondary-button w-full"><BellPlus className="h-3.5 w-3.5" aria-hidden="true" />Add Alert Rule</button>
        {rules.map((item) => (
          <div key={item.id} className="flex items-center gap-2 rounded-md border border-[#29323d] bg-[#12171d] px-3 py-2">
            <div className="min-w-0 flex-1"><p className="truncate font-mono text-[9px] text-[#cbd5df]">{item.rule}</p><p className="mt-0.5 text-[8px] text-[#778595]">{item.channel} · {cooldown}s cooldown</p></div>
            <button type="button" aria-label={`Delete ${item.rule}`} onClick={() => setRules((current) => current.filter((ruleItem) => ruleItem.id !== item.id))} className="icon-button"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></button>
          </div>
        ))}
      </div>
    </section>
  );
}
