'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

interface Rule {
  id: string;
  name: string;
  severity: 'critical' | 'warning' | 'info';
  enabled: boolean;
  pattern: string;
}

const mockRules: Rule[] = [
  {
    id: '1',
    name: 'No Hardcoded Secrets',
    severity: 'critical',
    enabled: true,
    pattern: 'SECRET_KEY\\s*=.*',
  },
  {
    id: '2',
    name: 'Token Expiration Check',
    severity: 'warning',
    enabled: true,
    pattern: 'setExpirationTime.*',
  },
  {
    id: '3',
    name: 'Code Comment Quality',
    severity: 'info',
    enabled: false,
    pattern: 'TODO|FIXME',
  },
];

export default function RuleSetEditor() {
  const [isOpen, setIsOpen] = useState(false);
  const [newRuleName, setNewRuleName] = useState('');
  const [newRulePattern, setNewRulePattern] = useState('');
  // cast: in .tsx, useState<...>(...) parses as JSX to babel
  const [editingRule, setEditingRule] = useState(null as Rule | null);
  const [rules, setRules] = useState(mockRules as Rule[]);

  const handleOpen = () => setIsOpen(true);
  const handleClose = () => {
    setIsOpen(false);
    setNewRuleName('');
    setNewRulePattern('');
    setEditingRule(null);
  };
  const handleAddRule = () => {
    if (!newRuleName || !newRulePattern) return;
    const newRule: Rule = {
      id: Date.now().toString(),
      name: newRuleName,
      severity: 'info',
      enabled: true,
      pattern: newRulePattern,
    };
    setRules([...rules, newRule]);
    setNewRuleName('');
    setNewRulePattern('');
  };
  const handleDeleteRule = (id: string) => {
    setRules(rules.filter(rule => rule.id !== id));
  };
  const handleToggleRule = (id: string) => {
    setRules(
      rules.map(rule =>
        rule.id === id ? { ...rule, enabled: !rule.enabled } : rule
      )
    );
  };
  const handleSaveRule = (rule: Rule) => {
    setRules(
      rules.map(r => (r.id === rule.id ? rule : r))
    );
    setEditingRule(null);
  };

  return (
    <div className="relative">
      <button
        onClick={handleOpen}
        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
      >
        Manage Rules
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold">Rule Set Editor</h2>
              <button
                onClick={handleClose}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            {editingRule ? (
              <div className="space-y-4">
                <div>
                  <label htmlFor="rule-name" className="text-sm font-medium">Name:</label>
                  <input
                    id="rule-name"
                    value={editingRule.name}
                    onChange={e => setEditingRule({ ...editingRule, name: e.target.value })}
                    className="border rounded px-3 py-1 w-full"
                  />
                </div>
                <div>
                  <label htmlFor="rule-pattern" className="text-sm font-medium">Pattern:</label>
                  <input
                    id="rule-pattern"
                    value={editingRule.pattern}
                    onChange={e => setEditingRule({ ...editingRule, pattern: e.target.value })}
                    className="border rounded px-3 py-1 w-full"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Severity:</label>
                  <select
                    value={editingRule.severity}
                    onChange={e => setEditingRule({ ...editingRule, severity: e.target.value as 'critical' | 'warning' | 'info' })}
                    className="border rounded px-3 py-1 w-full"
                  >
                    <option value="critical">Critical</option>
                    <option value="warning">Warning</option>
                    <option value="info">Info</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Enabled:</label>
                  <select
                    value={editingRule.enabled.toString()}
                    onChange={e => setEditingRule({ ...editingRule, enabled: e.target.value === 'true' })}
                    className="border rounded px-3 py-1 w-full"
                  >
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {rules.map(rule => (
                  <div
                    key={rule.id}
                    className={`p-4 rounded cursor-pointer transition-colors ${rule.enabled ? 'bg-card' : 'bg-muted/50'}`}
                    onClick={() => setEditingRule(rule)}
                    data-testid="rule-card"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{rule.name}</span>
                      <span className={cn(
                        'text-sm',
                        rule.severity === 'critical' && 'text-red-600',
                        rule.severity === 'warning' && 'text-yellow-600',
                        rule.severity === 'info' && 'text-blue-600'
                      )}>{rule.severity}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 capitalize">{rule.pattern}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {rule.enabled ? 'Enabled' : 'Disabled'}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end space-x-2 pt-6">
              <button
                onClick={handleClose}
                className="px-4 py-2 bg-gray-300 text-gray-700 rounded hover:bg-gray-400"
              >
                Cancel
              </button>
              {editingRule ? (
                <button
                  onClick={() => handleSaveRule(editingRule)}
                  className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                >
                  Save
                </button>
              ) : (
                <button
                  onClick={handleAddRule}
                  className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                >
                  Add Rule
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}