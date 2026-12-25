'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Save } from 'lucide-react';
import { createReviewRuleSet, getReviewRuleSets, type ReviewRuleSet } from '@/lib/reviewApi';

export default function RuleSetEditor() {
  const [rulesets, setRulesets] = useState([] as ReviewRuleSet[]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rulesJson, setRulesJson] = useState('{\n  \n}');

  const loadRulesets = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      setRulesets(await getReviewRuleSets());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load review rulesets.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRulesets();
  }, [loadRulesets]);

  const createRuleset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setFeedback('');

    let rules: unknown;
    try {
      rules = JSON.parse(rulesJson);
    } catch {
      setError('Rules must be valid JSON.');
      return;
    }
    if (typeof rules !== 'object' || rules === null || Array.isArray(rules)) {
      setError('Rules must be a JSON object.');
      return;
    }

    setIsSaving(true);
    try {
      const saved = await createReviewRuleSet({
        name: name.trim(),
        description: description.trim() || undefined,
        rules: rules as Record<string, unknown>,
      });
      setRulesets((current) => [saved, ...current]);
      setName('');
      setDescription('');
      setRulesJson('{\n  \n}');
      setIsCreating(false);
      setFeedback('Ruleset created and saved to the gateway.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this ruleset.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-full bg-[#0b0d10] px-5 pb-10 pt-7 text-[#e9edf3] md:px-8">
      <div className="mx-auto max-w-[1200px]">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">AI configuration / Guardrails</p>
            <h1 className="text-3xl font-semibold tracking-[-0.045em]">Review rules</h1>
            <p className="mt-2 text-[12px] text-[#8692a1]">Rulesets below are read from the gateway. New rulesets are persisted there.</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void loadRulesets()} disabled={isLoading} className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#303a47] bg-[#141920] px-3 text-[10px] text-[#aeb9c6] transition-colors hover:bg-[#1b212a] disabled:cursor-wait disabled:opacity-50">
              <RefreshCw className="h-3 w-3" aria-hidden="true" /> Refresh
            </button>
            <button type="button" onClick={() => { setIsCreating((value) => !value); setError(''); setFeedback(''); }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-indigo-300/20 bg-indigo-300 px-3 text-[10px] font-semibold text-[#11131a] transition-colors hover:bg-indigo-200">
              <Plus className="h-3 w-3" aria-hidden="true" /> Create ruleset
            </button>
          </div>
        </header>

        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#252d38] bg-[#11161d] px-4 py-3.5">
            <p className="text-[9px] text-[#8290a0]">Saved rulesets</p>
            <p className="mt-2 font-mono text-xl text-[#e8edf3]">{isLoading ? '…' : rulesets.length.toString().padStart(2, '0')}</p>
          </div>
          <div className="rounded-xl border border-[#252d38] bg-[#11161d] px-4 py-3.5">
            <p className="text-[9px] text-[#8290a0]">Default ruleset</p>
            <p className="mt-2 truncate font-mono text-sm text-[#e8edf3]">{rulesets.find((ruleset) => ruleset.is_default)?.name ?? 'Not configured'}</p>
          </div>
        </div>

        {error && <p role="alert" className="mb-4 rounded-lg border border-rose-300/20 bg-rose-400/[0.06] px-3 py-2.5 text-[10px] text-rose-200">{error}</p>}
        {feedback && <p role="status" className="mb-4 rounded-lg border border-emerald-300/20 bg-emerald-400/[0.06] px-3 py-2.5 text-[10px] text-emerald-200">{feedback}</p>}

        {isCreating && (
          <form onSubmit={createRuleset} className="mb-5 space-y-4 rounded-xl border border-[#303a47] bg-[#10141a] p-4 md:p-5">
            <div>
              <h2 className="text-[12px] font-semibold text-[#e0e6ee]">New ruleset</h2>
              <p className="mt-1 text-[10px] text-[#788595]">The gateway accepts a JSON rules object. Editing and deletion are not yet exposed by its API.</p>
            </div>
            <label className="block text-[10px] text-[#aeb9c6]">
              Name
              <input required value={name} onChange={(event) => setName(event.target.value)} maxLength={255} className="mt-1.5 h-9 w-full rounded-md border border-[#2b3440] bg-[#0c1015] px-3 text-[11px] text-[#e5eaf1] outline-none focus:border-indigo-300/50 focus:ring-1 focus:ring-indigo-300/20" />
            </label>
            <label className="block text-[10px] text-[#aeb9c6]">
              Description <span className="text-[#657282]">(optional)</span>
              <input value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1.5 h-9 w-full rounded-md border border-[#2b3440] bg-[#0c1015] px-3 text-[11px] text-[#e5eaf1] outline-none focus:border-indigo-300/50 focus:ring-1 focus:ring-indigo-300/20" />
            </label>
            <label className="block text-[10px] text-[#aeb9c6]">
              Rules JSON
              <textarea required value={rulesJson} onChange={(event) => setRulesJson(event.target.value)} rows={8} spellCheck={false} className="mt-1.5 w-full resize-y rounded-md border border-[#2b3440] bg-[#0c1015] p-3 font-mono text-[10px] leading-5 text-[#dce2e9] outline-none focus:border-indigo-300/50 focus:ring-1 focus:ring-indigo-300/20" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setIsCreating(false)} className="rounded-md border border-[#303a47] px-3 py-2 text-[10px] text-[#aeb9c6] hover:bg-[#1b212a]">Cancel</button>
              <button type="submit" disabled={isSaving || !name.trim()} className="inline-flex items-center gap-1.5 rounded-md bg-indigo-300 px-3 py-2 text-[10px] font-semibold text-[#11131a] hover:bg-indigo-200 disabled:cursor-not-allowed disabled:opacity-50">
                <Save className="h-3 w-3" aria-hidden="true" /> {isSaving ? 'Saving…' : 'Save ruleset'}
              </button>
            </div>
          </form>
        )}

        <section className="overflow-hidden rounded-xl border border-[#252d38] bg-[#10141a]">
          <div className="border-b border-[#252d38] px-4 py-4">
            <h2 className="text-[12px] font-semibold text-[#e0e6ee]">Saved rulesets</h2>
            <p className="mt-1 text-[9px] text-[#788595]">Configuration shown exactly as stored by the API.</p>
          </div>
          {isLoading ? (
            <p className="px-4 py-10 text-center text-[10px] text-[#8290a0]" role="status">Loading saved rulesets…</p>
          ) : rulesets.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-[11px] text-[#cbd3dd]">No rulesets have been saved.</p>
              <p className="mt-2 text-[10px] text-[#788595]">Create one to store review configuration in the gateway.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#252d38]">
              {rulesets.map((ruleset) => (
                <li key={ruleset.id} className="p-4 md:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[12px] font-medium text-[#e4e9ef]">{ruleset.name}</h3>
                        {ruleset.is_default && <span className="rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2 py-0.5 text-[9px] text-emerald-200">Default</span>}
                      </div>
                      <p className="mt-1 text-[10px] text-[#8290a0]">{ruleset.description || 'No description'}</p>
                    </div>
                    <span className="font-mono text-[9px] text-[#718092]">{Object.keys(ruleset.rules).length} top-level rule entries</span>
                  </div>
                  <details className="mt-3">
                    <summary className="w-fit cursor-pointer text-[10px] text-indigo-200 hover:text-indigo-100">View stored configuration</summary>
                    <pre className="mt-2 overflow-x-auto rounded-lg border border-[#252d38] bg-[#0c1015] p-3 font-mono text-[9px] leading-4 text-[#b8c3d0]">{JSON.stringify(ruleset.rules, null, 2)}</pre>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
