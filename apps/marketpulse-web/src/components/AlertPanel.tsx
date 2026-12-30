import { useEffect, useState } from 'react';
import { BellPlus, Trash2 } from 'lucide-react';
import { createAlert, deleteAlert, fetchAlerts } from '../lib/marketpulseApi';

interface AlertItem {
  id: string;
  rule: string;
  channel: string;
  cooldown: number;
  persisted: boolean;
}

export function AlertPanel() {
  const [rule, setRule] = useState('price_change > 5%');
  const [channel, setChannel] = useState('WebSocket');
  const [cooldown, setCooldown] = useState('300');
  const [rules, setRules] = useState<AlertItem[]>([]);

  useEffect(() => {
    let active = true;
    fetchAlerts().then(
      (rows) => {
        if (!active) return;
        setRules(
          rows.map((row) => ({
            id: row.id,
            rule: JSON.stringify(row.condition_expr),
            channel: row.channels[0] ?? 'WebSocket',
            cooldown: row.cooldown_seconds,
            persisted: true,
          }))
        );
      },
      () => {
        // Keep local-only alert composer usable when API is offline.
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const addRule = async () => {
    const cooldownSeconds = Number(cooldown) || 0;
    try {
      const saved = await createAlert({
        condition_expr: { field: 'price_change', operator: '>', value: rule },
        channels: [channel.toLowerCase()],
        cooldown_seconds: cooldownSeconds,
      });
      setRules((current) => [
        {
          id: saved.id,
          rule,
          channel,
          cooldown: saved.cooldown_seconds,
          persisted: true,
        },
        ...current,
      ]);
    } catch {
      setRules((current) => [
        { id: String(Date.now()), rule, channel, cooldown: cooldownSeconds, persisted: false },
        ...current,
      ]);
    }
  };

  const removeRule = async (item: AlertItem) => {
    if (item.persisted) {
      try {
        await deleteAlert(item.id);
      } catch {
        // Remove locally only if offline handling is desired; skip silently to keep UI responsive.
      }
    }
    setRules((current) => current.filter((ruleItem) => ruleItem.id !== item.id));
  };

  return (
    <section className="market-card" aria-labelledby="alerts-heading">
      <div className="market-card-header">
        <div>
          <h2 id="alerts-heading" className="text-base font-medium tracking-[-0.02em] text-white">
            Alert Rules
          </h2>
          <p className="mt-0.5 font-mono text-[10.5px] text-[#9a9a9a]">
            {rules.length} active rule{rules.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>
      <div className="space-y-3.5 p-4">
        <label className="field-label">
          Condition
          <input
            value={rule}
            onChange={(event) => setRule(event.target.value)}
            className="market-input mt-1.5 w-full font-mono"
          />
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="field-label">
            Channel
            <select
              value={channel}
              onChange={(event) => setChannel(event.target.value)}
              className="market-select mt-1.5 w-full"
            >
              <option>WebSocket</option>
              <option>Email</option>
              <option>Webhook</option>
            </select>
          </label>
          <label className="field-label">
            Cooldown (seconds)
            <input
              type="number"
              min="0"
              value={cooldown}
              onChange={(event) => setCooldown(event.target.value)}
              className="market-input mt-1.5 w-full font-mono"
            />
          </label>
        </div>
        <button type="button" onClick={() => void addRule()} className="secondary-button w-full">
          <BellPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Alert Rule
        </button>
        {rules.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#050505] px-3.5 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-[11px] text-white">{item.rule}</p>
              <p className="mt-0.5 font-mono text-[10px] text-[#9a9a9a]">
                {item.channel} · {item.cooldown}s cooldown
                {item.persisted ? '' : ' · local'}
              </p>
            </div>
            <button
              type="button"
              aria-label={`Delete ${item.rule}`}
              onClick={() => void removeRule(item)}
              className="icon-button h-7 w-7"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
