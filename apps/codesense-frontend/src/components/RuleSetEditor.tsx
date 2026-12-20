'use client';

import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bug,
  Check,
  GripVertical,
  Gauge,
  Paintbrush,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { mockReviewRules } from '@/lib/mockReviewRules';
import type { ReviewRule, ReviewRuleCategory, ReviewRuleSeverity } from '@/types/reviewRule';

const categories = ['All rules', 'Security', 'Performance', 'Bugs', 'Style'] as const;
type CategoryFilter = (typeof categories)[number];

const categoryConfig = {
  Security: { icon: Shield, tint: 'text-rose-200', surface: 'bg-rose-400/10' },
  Performance: { icon: Gauge, tint: 'text-amber-200', surface: 'bg-amber-300/10' },
  Bugs: { icon: Bug, tint: 'text-sky-200', surface: 'bg-sky-300/10' },
  Style: { icon: Paintbrush, tint: 'text-violet-200', surface: 'bg-violet-300/10' },
} as const;

const severityConfig: Record<ReviewRuleSeverity, string> = {
  critical: 'border-rose-300/20 bg-rose-400/10 text-rose-200',
  warning: 'border-amber-300/20 bg-amber-300/10 text-amber-200',
  info: 'border-sky-300/20 bg-sky-300/10 text-sky-200',
};

const emptyRule: ReviewRule = {
  id: '',
  name: '',
  category: 'Security',
  severity: 'warning',
  enabled: true,
  description: '',
  prompt: '',
};

export default function RuleSetEditor() {
  const [rules, setRules] = useState(mockReviewRules as ReviewRule[]);
  const [savedRules, setSavedRules] = useState(mockReviewRules as ReviewRule[]);
  const [category, setCategory] = useState('All rules' as CategoryFilter);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState(null as ReviewRule | null);
  const [isCreating, setIsCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null as ReviewRule | null);
  const [draggedRuleId, setDraggedRuleId] = useState(null as string | null);
  const [feedback, setFeedback] = useState('');

  const enabledCount = rules.filter((rule) => rule.enabled).length;
  const filteredRules = useMemo(() => rules.filter((rule) => {
    const matchesCategory = category === 'All rules' || rule.category === category;
    const matchesSearch = `${rule.name} ${rule.description}`.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  }), [category, rules, search]);
  const previewRules = rules.filter((rule) => rule.enabled);
  const isDirty = JSON.stringify(rules) !== JSON.stringify(savedRules);

  const openEditor = (rule: ReviewRule) => {
    setDraft({ ...rule });
    setIsCreating(false);
    setFeedback('');
  };

  const openNewRule = () => {
    setDraft({ ...emptyRule });
    setIsCreating(true);
    setFeedback('');
  };

  const updateDraft = (changes: Partial<ReviewRule>) => {
    setDraft((current) => current ? { ...current, ...changes } : current);
  };

  const saveDraft = () => {
    if (!draft || !draft.name.trim() || !draft.prompt.trim()) return;

    if (isCreating) {
      setRules((current) => [...current, { ...draft, id: `custom-${Date.now()}`, name: draft.name.trim() }]);
      setFeedback('Custom rule added. Save changes to keep this preview configuration.');
    } else {
      setRules((current) => current.map((rule) => rule.id === draft.id ? { ...draft, name: draft.name.trim() } : rule));
      setFeedback('Rule updated. Save changes to keep this preview configuration.');
    }

    setDraft(null);
  };

  const moveRule = (ruleId: string, direction: -1 | 1) => {
    setRules((current) => {
      const currentIndex = current.findIndex((rule) => rule.id === ruleId);
      const targetIndex = currentIndex + direction;
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= current.length) return current;
      const next = [...current];
      [next[currentIndex], next[targetIndex]] = [next[targetIndex], next[currentIndex]];
      return next;
    });
  };

  const handleDrop = (targetId: string) => {
    if (!draggedRuleId || draggedRuleId === targetId) return;
    setRules((current) => {
      const fromIndex = current.findIndex((rule) => rule.id === draggedRuleId);
      const toIndex = current.findIndex((rule) => rule.id === targetId);
      if (fromIndex < 0 || toIndex < 0) return current;
      const next = [...current];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    setDraggedRuleId(null);
  };

  const saveRules = () => {
    setSavedRules(rules.map((rule) => ({ ...rule })));
    setFeedback('Review rules saved in this preview session.');
  };

  const resetRules = () => {
    setRules(mockReviewRules.map((rule) => ({ ...rule })));
    setSavedRules(mockReviewRules.map((rule) => ({ ...rule })));
    setFeedback('Default rule set restored.');
  };

  return (
    <div className="min-h-full bg-[#0b0d10] px-5 pb-10 pt-7 text-[#e9edf3] md:px-8">
      <div className="mx-auto max-w-[1450px]">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">AI configuration / Guardrails</p>
            <h1 className="text-3xl font-semibold tracking-[-0.045em]">Review rules</h1>
            <p className="mt-2 text-[12px] text-[#8692a1]">Shape the reviewer’s instincts with rules written for your codebase.</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={resetRules} className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#303a47] bg-[#141920] px-3 text-[10px] text-[#aeb9c6] transition-colors hover:bg-[#1b212a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
              <RotateCcw className="h-3 w-3" aria-hidden="true" /> Reset defaults
            </button>
            <button type="button" onClick={saveRules} disabled={!isDirty} className="inline-flex h-9 items-center gap-2 rounded-lg border border-indigo-300/20 bg-indigo-300 px-3 text-[10px] font-semibold text-[#11131a] transition-colors hover:bg-indigo-200 disabled:cursor-not-allowed disabled:opacity-45">
              <Save className="h-3 w-3" aria-hidden="true" /> Save changes
            </button>
          </div>
        </header>

        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#252d38] bg-[#11161d] px-4 py-3.5"><p className="text-[9px] text-[#8290a0]">Rules in this set</p><p className="mt-2 font-mono text-xl text-[#e8edf3]">{rules.length.toString().padStart(2, '0')}</p></div>
          <div className="rounded-xl border border-[#252d38] bg-[#11161d] px-4 py-3.5"><p className="text-[9px] text-[#8290a0]">Active rules</p><p className="mt-2 font-mono text-xl text-emerald-200">{enabledCount.toString().padStart(2, '0')}</p></div>
          <div className="rounded-xl border border-[#252d38] bg-[#11161d] px-4 py-3.5"><p className="text-[9px] text-[#8290a0]">Rule categories</p><p className="mt-2 font-mono text-xl text-[#e8edf3]">04</p></div>
        </div>

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(310px,0.8fr)]">
          <section className="min-w-0 overflow-hidden rounded-xl border border-[#252d38] bg-[#10141a]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252d38] px-4 py-4">
              <div>
                <h2 className="text-[12px] font-semibold text-[#e0e6ee]">Rule library</h2>
                <p className="mt-1 text-[9px] text-[#788595]">Drag to reorder · higher rules are considered first</p>
              </div>
              <button type="button" onClick={openNewRule} className="inline-flex items-center gap-1.5 rounded-md border border-[#343e4b] bg-[#171d25] px-2.5 py-2 text-[9px] font-medium text-[#d9e0e9] hover:border-indigo-300/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
                <Plus className="h-3 w-3 text-indigo-200" aria-hidden="true" /> New rule
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252d38] px-3 py-2.5">
              <div className="flex max-w-full items-center gap-0.5 overflow-x-auto" role="group" aria-label="Filter rules by category">
                {categories.map((item) => (
                  <button type="button" key={item} onClick={() => setCategory(item)} aria-pressed={category === item} className={cn('shrink-0 rounded px-2.5 py-1.5 text-[9px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400', category === item ? 'bg-[#252c38] text-[#e7ecf3]' : 'text-[#8290a0] hover:text-[#d1d9e3]')}>{item}</button>
                ))}
              </div>
              <label className="flex items-center gap-1.5 rounded-md border border-[#29323e] bg-[#0d1116] px-2 py-1.5">
                <Search className="h-3 w-3 text-[#768393]" aria-hidden="true" />
                <span className="sr-only">Search rules</span>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search rules" className="w-24 bg-transparent text-[9px] text-[#dce2e9] outline-none placeholder:text-[#687585]" />
              </label>
            </div>
            <div className="divide-y divide-[#242c36]">
              {filteredRules.map((rule) => {
                const config = categoryConfig[rule.category];
                const CategoryIcon = config.icon;
                const position = rules.findIndex((item) => item.id === rule.id);
                return (
                  <article
                    key={rule.id}
                    draggable
                    onDragStart={() => setDraggedRuleId(rule.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => handleDrop(rule.id)}
                    onDragEnd={() => setDraggedRuleId(null)}
                    className={cn('group flex gap-2.5 px-3.5 py-3.5 transition-colors hover:bg-[#131920]', draggedRuleId === rule.id && 'opacity-40')}
                    data-testid="rule-card"
                  >
                    <span className="mt-1 text-[#536071]" aria-hidden="true"><GripVertical className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CategoryIcon className={cn('h-3.5 w-3.5', config.tint)} aria-hidden="true" />
                        <h3 className="text-[11px] font-medium text-[#e0e6ee]">{rule.name}</h3>
                        <span className={cn('rounded border px-1.5 py-0.5 text-[8px] uppercase tracking-[0.1em]', severityConfig[rule.severity])}>{rule.severity}</span>
                        <span className="text-[9px] text-[#6f7d8c]">{rule.category}</span>
                      </div>
                      <p className="mt-1.5 max-w-2xl text-[10px] leading-4 text-[#8996a5]">{rule.description}</p>
                      <div className="mt-2 flex items-center gap-1.5 font-mono text-[8px] text-[#687585]"><span className="rounded bg-[#1a2028] px-1.5 py-0.5">PRIORITY {String(position + 1).padStart(2, '0')}</span><span>{rule.enabled ? 'Included in reviewer context' : 'Excluded from reviewer context'}</span></div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button type="button" onClick={() => moveRule(rule.id, -1)} disabled={position === 0} aria-label={`Move ${rule.name} up`} className="rounded p-1.5 text-[#6c7988] hover:bg-[#222a34] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"><ArrowUp className="h-3 w-3" aria-hidden="true" /></button>
                      <button type="button" onClick={() => moveRule(rule.id, 1)} disabled={position === rules.length - 1} aria-label={`Move ${rule.name} down`} className="rounded p-1.5 text-[#6c7988] hover:bg-[#222a34] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"><ArrowDown className="h-3 w-3" aria-hidden="true" /></button>
                      <button type="button" onClick={() => openEditor(rule)} aria-label={`Edit ${rule.name}`} className="rounded p-1.5 text-[#6c7988] hover:bg-[#222a34] hover:text-indigo-200"><Pencil className="h-3 w-3" aria-hidden="true" /></button>
                      <button type="button" onClick={() => setDeleteTarget(rule)} aria-label={`Delete ${rule.name}`} className="rounded p-1.5 text-[#6c7988] hover:bg-rose-400/10 hover:text-rose-200"><Trash2 className="h-3 w-3" aria-hidden="true" /></button>
                      <button type="button" role="switch" aria-checked={rule.enabled} aria-label={`${rule.enabled ? 'Disable' : 'Enable'} ${rule.name}`} onClick={() => setRules((current) => current.map((item) => item.id === rule.id ? { ...item, enabled: !item.enabled } : item))} className={cn('relative ml-1 h-4 w-7 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400', rule.enabled ? 'bg-emerald-400/80' : 'bg-[#394350]')}>
                        <span className={cn('absolute top-0.5 h-3 w-3 rounded-full bg-white transition-transform', rule.enabled ? 'translate-x-3.5' : 'translate-x-0.5')} />
                      </button>
                    </div>
                  </article>
                );
              })}
              {filteredRules.length === 0 && <p className="px-5 py-10 text-center text-[10px] text-[#8290a0]">No rules match this category or search.</p>}
            </div>
            <div className="flex items-center justify-between border-t border-[#252d38] px-4 py-3 text-[9px] text-[#718092]">
              <span>{filteredRules.length} shown · {enabledCount} enabled</span>
              <span className="inline-flex items-center gap-1.5"><SlidersHorizontal className="h-3 w-3" aria-hidden="true" /> Priority order applies per repository</span>
            </div>
          </section>

          <aside className="rounded-xl border border-[#252d38] bg-[#10141a]">
            <div className="flex items-center gap-2 border-b border-[#252d38] px-4 py-4">
              <Sparkles className="h-4 w-4 text-indigo-200" aria-hidden="true" />
              <div><h2 className="text-[11px] font-semibold text-[#e0e6ee]">Prompt preview</h2><p className="mt-1 text-[9px] text-[#788595]">What CodeSense receives before each review</p></div>
            </div>
            <div className="p-4">
              <div className="rounded-lg border border-[#2b3440] bg-[#0c1015] p-3">
                <p className="font-mono text-[9px] leading-5 text-[#aab6c4]">You are reviewing a pull request for Acme Engineering. Prioritize actionable bugs and security issues. Avoid repeating existing tests.</p>
              </div>
              <div className="my-3 flex items-center gap-2 text-[8px] uppercase tracking-[0.15em] text-[#687585]"><span className="h-px flex-1 bg-[#28313c]" />Active rules · {previewRules.length}<span className="h-px flex-1 bg-[#28313c]" /></div>
              <div className="space-y-2">
                {previewRules.map((rule, index) => {
                  const config = categoryConfig[rule.category];
                  const CategoryIcon = config.icon;
                  return (
                    <div key={rule.id} className="rounded-lg border border-[#252d38] bg-[#11161d] p-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[8px] text-[#677485]">{String(index + 1).padStart(2, '0')}</span>
                        <CategoryIcon className={cn('h-3 w-3', config.tint)} aria-hidden="true" />
                        <span className="text-[9px] font-medium text-[#d2dae4]">{rule.name}</span>
                      </div>
                      <p className="mt-1.5 line-clamp-3 pl-6 text-[9px] leading-4 text-[#778493]">{rule.prompt}</p>
                    </div>
                  );
                })}
                {previewRules.length === 0 && <p className="py-4 text-center text-[10px] text-[#778493]">Enable a rule to preview its instructions.</p>}
              </div>
            </div>
            <div className="border-t border-[#252d38] px-4 py-3 text-[9px] leading-4 text-[#6f7c8b]">Custom rule edits affect this preview. Repository-specific settings can override the workspace set.</div>
          </aside>
        </div>
        <p className="mt-4 flex min-h-4 items-center gap-1.5 text-[9px] text-[#768393]" role="status" aria-live="polite">
          {feedback && <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />}{feedback || (isDirty ? 'Unsaved changes' : 'All changes saved in this preview')}
        </p>
      </div>

      {draft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDraft(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="rule-dialog-title" className="w-full max-w-xl rounded-xl border border-[#303a47] bg-[#11161d] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#29323e] px-5 py-4">
              <div><p className="font-mono text-[9px] uppercase tracking-[0.16em] text-indigo-200">{isCreating ? 'Custom rule' : 'Edit rule'}</p><h2 id="rule-dialog-title" className="mt-1 text-sm font-semibold text-[#e7ecf3]">{isCreating ? 'Add a review rule' : 'Refine this rule'}</h2></div>
              <button type="button" onClick={() => setDraft(null)} aria-label="Close rule editor" className="rounded p-1.5 text-[#8390a0] hover:bg-[#222a34] hover:text-white"><X className="h-4 w-4" aria-hidden="true" /></button>
            </div>
            <form onSubmit={(event) => { event.preventDefault(); saveDraft(); }} className="space-y-4 p-5">
              <label className="block text-[10px] text-[#95a1af]">Rule name
                <input autoFocus required maxLength={70} value={draft.name} onChange={(event) => updateDraft({ name: event.target.value })} placeholder="e.g. Validate webhook signatures" className="mt-1.5 block w-full rounded-md border border-[#303a47] bg-[#0b0f14] px-3 py-2.5 text-[11px] text-[#e1e6ed] outline-none focus:border-indigo-300/50 focus:ring-1 focus:ring-indigo-300/20" />
              </label>
              <label className="block text-[10px] text-[#95a1af]">Description
                <input value={draft.description} onChange={(event) => updateDraft({ description: event.target.value })} placeholder="What should reviewers look for?" className="mt-1.5 block w-full rounded-md border border-[#303a47] bg-[#0b0f14] px-3 py-2.5 text-[11px] text-[#e1e6ed] outline-none focus:border-indigo-300/50 focus:ring-1 focus:ring-indigo-300/20" />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-[10px] text-[#95a1af]">Category
                  <select value={draft.category} onChange={(event) => updateDraft({ category: event.target.value as ReviewRuleCategory })} className="mt-1.5 block w-full rounded-md border border-[#303a47] bg-[#0b0f14] px-3 py-2.5 text-[11px] text-[#e1e6ed] outline-none focus:border-indigo-300/50">
                    {categories.slice(1).map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </label>
                <label className="block text-[10px] text-[#95a1af]">Severity
                  <select value={draft.severity} onChange={(event) => updateDraft({ severity: event.target.value as ReviewRuleSeverity })} className="mt-1.5 block w-full rounded-md border border-[#303a47] bg-[#0b0f14] px-3 py-2.5 text-[11px] capitalize text-[#e1e6ed] outline-none focus:border-indigo-300/50">
                    <option value="critical">Critical</option><option value="warning">Warning</option><option value="info">Informational</option>
                  </select>
                </label>
              </div>
              <label className="block text-[10px] text-[#95a1af]">Reviewer instruction
                <textarea required rows={5} value={draft.prompt} onChange={(event) => updateDraft({ prompt: event.target.value })} placeholder="Describe the signal, the risk, and what a useful finding should include." className="mt-1.5 block w-full resize-y rounded-md border border-[#303a47] bg-[#0b0f14] px-3 py-2.5 font-mono text-[10px] leading-5 text-[#d4dce6] outline-none focus:border-indigo-300/50 focus:ring-1 focus:ring-indigo-300/20" />
              </label>
              <div className="flex items-center justify-between border-t border-[#29323e] pt-4">
                <label className="flex items-center gap-2 text-[10px] text-[#8996a5]">
                  <input type="checkbox" checked={draft.enabled} onChange={(event) => updateDraft({ enabled: event.target.checked })} className="accent-indigo-300" />
                  Enable this rule
                </label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setDraft(null)} className="rounded-md border border-[#343e4b] px-3 py-2 text-[10px] text-[#aab5c2] hover:bg-[#1b222b]">Cancel</button>
                  <button type="submit" disabled={!draft.name.trim() || !draft.prompt.trim()} className="rounded-md bg-indigo-300 px-3 py-2 text-[10px] font-semibold text-[#11131a] hover:bg-indigo-200 disabled:cursor-not-allowed disabled:opacity-45">{isCreating ? 'Add rule' : 'Save rule'}</button>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4" role="presentation">
          <section role="alertdialog" aria-modal="true" aria-labelledby="delete-rule-title" className="w-full max-w-sm rounded-xl border border-[#303a47] bg-[#11161d] p-5 shadow-2xl">
            <h2 id="delete-rule-title" className="text-sm font-semibold text-[#e7ecf3]">Delete “{deleteTarget.name}”?</h2>
            <p className="mt-2 text-[10px] leading-5 text-[#8b98a6]">This rule will be removed from the current preview configuration.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="rounded-md border border-[#343e4b] px-3 py-2 text-[10px] text-[#aab5c2] hover:bg-[#1b222b]">Cancel</button>
              <button type="button" onClick={() => { setRules((current) => current.filter((rule) => rule.id !== deleteTarget.id)); setDeleteTarget(null); }} className="inline-flex items-center gap-1.5 rounded-md bg-rose-400/15 px-3 py-2 text-[10px] font-medium text-rose-200 hover:bg-rose-400/25"><Trash2 className="h-3 w-3" aria-hidden="true" /> Delete rule</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
