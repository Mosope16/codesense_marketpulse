'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import {
  createReviewRuleSet,
  deleteReviewRuleSet,
  getReviewRuleSets,
  updateReviewRuleSet,
  type ReviewRuleSet,
} from '@/lib/reviewApi';

export default function RuleSetEditor() {
  const [rulesets, setRulesets] = useState([] as ReviewRuleSet[]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rulesJson, setRulesJson] = useState('{\n  \n}');

  const startEdit = (ruleset: ReviewRuleSet) => {
    setIsCreating(true);
    setEditingId(ruleset.id);
    setName(ruleset.name);
    setDescription(ruleset.description ?? '');
    setRulesJson(JSON.stringify(ruleset.rules, null, 2));
    setError('');
    setFeedback('');
  };

  const resetForm = () => {
    setIsCreating(false);
    setEditingId(null);
    setName('');
    setDescription('');
    setRulesJson('{\n  \n}');
  };

  const handleSetDefault = async (rulesetId: string) => {
    setError('');
    setFeedback('');
    try {
      await updateReviewRuleSet(rulesetId, { is_default: true });
      await loadRulesets();
      setFeedback('Default ruleset updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update default ruleset.');
    }
  };

  const handleDelete = async (rulesetId: string) => {
    setError('');
    setFeedback('');
    try {
      await deleteReviewRuleSet(rulesetId);
      setRulesets((current) => current.filter((item) => item.id !== rulesetId));
      setFeedback('Ruleset deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete ruleset.');
    }
  };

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
      if (editingId) {
        const updated = await updateReviewRuleSet(editingId, {
          name: name.trim(),
          description: description.trim() || undefined,
          rules: rules as Record<string, unknown>,
        });
        setRulesets((current) => current.map((item) => (item.id === editingId ? updated : item)));
        resetForm();
        setFeedback('Ruleset updated.');
      } else {
        const saved = await createReviewRuleSet({
          name: name.trim(),
          description: description.trim() || undefined,
          rules: rules as Record<string, unknown>,
        });
        setRulesets((current) => [saved, ...current]);
        resetForm();
        setFeedback('Ruleset created and saved to the gateway.');
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this ruleset.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-full bg-black px-5 pb-12 pt-8 text-white md:px-8">
      <div className="mx-auto max-w-[1200px]">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#9a9a9a]">
              [ 05 ] AI configuration / Guardrails
            </p>
            <h1 className="text-[clamp(1.9rem,3.4vw,2.6rem)] font-medium leading-[1.08] tracking-[-0.04em] text-white">
              Review{' '}
              <em className="font-serif text-[1.12em] font-normal italic text-[#9a9a9a]">rules</em>
            </h1>
            <p className="mt-2 text-sm text-[#9a9a9a]">
              Rulesets below are read from the gateway. New rulesets are persisted there.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadRulesets()}
              disabled={isLoading}
              className="aw-btn-ghost h-9 px-3.5 text-xs disabled:cursor-wait disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                if (isCreating) resetForm();
                else {
                  setIsCreating(true);
                  setEditingId(null);
                }
                setError('');
                setFeedback('');
              }}
              className="aw-btn-solid h-9 px-3.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Create ruleset
            </button>
          </div>
        </header>

        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <div className="aw-surface px-5 py-4">
            <p className="text-xs text-[#9a9a9a]">Saved rulesets</p>
            <p className="mt-2 font-mono text-2xl tabular-nums text-white">
              {isLoading ? '…' : rulesets.length.toString().padStart(2, '0')}
            </p>
          </div>
          <div className="aw-surface px-5 py-4">
            <p className="text-xs text-[#9a9a9a]">Default ruleset</p>
            <p className="mt-2 truncate font-mono text-sm text-white">
              {rulesets.find((ruleset) => ruleset.is_default)?.name ?? 'Not configured'}
            </p>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
          >
            {error}
          </p>
        )}
        {feedback && (
          <p
            role="status"
            className="mb-4 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
          >
            {feedback}
          </p>
        )}

        {isCreating && (
          <form onSubmit={createRuleset} className="aw-surface mb-5 space-y-4 p-5 md:p-6">
            <div>
              <h2 className="text-sm font-medium text-white">
                {editingId ? 'Edit ruleset' : 'New ruleset'}
              </h2>
              <p className="mt-1 text-xs text-[#9a9a9a]">
                Configure a JSON rules object stored in the gateway.
              </p>
            </div>
            <label className="block text-xs text-white/80">
              Name
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={255}
                className="mt-1.5 h-9 w-full rounded-lg border border-white/[0.12] bg-[#050505] px-3 text-xs text-white outline-none focus:border-white/35"
              />
            </label>
            <label className="block text-xs text-white/80">
              Description <span className="text-white/40">(optional)</span>
              <input
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="mt-1.5 h-9 w-full rounded-lg border border-white/[0.12] bg-[#050505] px-3 text-xs text-white outline-none focus:border-white/35"
              />
            </label>
            <label className="block text-xs text-white/80">
              Rules JSON
              <textarea
                required
                value={rulesJson}
                onChange={(event) => setRulesJson(event.target.value)}
                rows={8}
                spellCheck={false}
                className="mt-1.5 w-full resize-y rounded-lg border border-white/[0.12] bg-[#050505] p-3 font-mono text-xs leading-5 text-white outline-none focus:border-white/35"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={resetForm} className="aw-btn-ghost h-9 px-3.5 text-xs">
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || !name.trim()}
                className="aw-btn-solid h-9 px-3.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />{' '}
                {isSaving ? 'Saving…' : 'Save ruleset'}
              </button>
            </div>
          </form>
        )}

        <section className="aw-surface overflow-hidden">
          <div className="border-b border-white/[0.08] px-5 py-4">
            <h2 className="text-sm font-medium text-white">Saved rulesets</h2>
            <p className="mt-0.5 text-xs text-[#9a9a9a]">
              Configuration shown exactly as stored by the API.
            </p>
          </div>
          {isLoading ? (
            <p className="px-5 py-12 text-center text-xs text-[#9a9a9a]" role="status">
              Loading saved rulesets…
            </p>
          ) : rulesets.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm font-medium text-white">No rulesets have been saved.</p>
              <p className="mt-1.5 text-xs text-[#9a9a9a]">
                Create one to store review configuration in the gateway.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.07]">
              {rulesets.map((ruleset) => (
                <li key={ruleset.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-medium text-white">{ruleset.name}</h3>
                        {ruleset.is_default && (
                          <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#9a9a9a]">
                        {ruleset.description || 'No description'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10.5px] text-white/45">
                        {Object.keys(ruleset.rules).length} top-level rule entries
                      </span>
                      {!ruleset.is_default && (
                        <button
                          type="button"
                          onClick={() => void handleSetDefault(ruleset.id)}
                          className="aw-btn-ghost h-7 px-2.5 text-[11px]"
                        >
                          Set default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => startEdit(ruleset)}
                        className="aw-btn-ghost h-7 px-2.5 text-[11px]"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(ruleset.id)}
                        className="aw-btn-ghost h-7 px-2.5 text-[11px] text-rose-300 hover:text-rose-200"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" /> Delete
                      </button>
                    </div>
                  </div>
                  <details className="mt-3">
                    <summary className="w-fit cursor-pointer text-xs font-medium text-white/75 hover:text-white">
                      View stored configuration
                    </summary>
                    <pre className="mt-2 overflow-x-auto rounded-lg border border-white/[0.08] bg-[#050505] p-3.5 font-mono text-[11px] leading-5 text-white/80">
                      {JSON.stringify(ruleset.rules, null, 2)}
                    </pre>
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
