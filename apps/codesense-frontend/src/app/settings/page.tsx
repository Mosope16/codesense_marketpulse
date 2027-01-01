'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Bot, ChevronRight, Github, Save, SlidersHorizontal, UserRound } from 'lucide-react';
import { useAccount } from '@/lib/accountContext';
import {
  deleteLlmKey,
  getLlmKeyStatus,
  getWorkspaceSettings,
  saveLlmKey,
  saveWorkspaceSettings,
  type LLMKeyStatus,
  type LLMProvider,
  type WorkspacePreferences,
} from '@/lib/reviewApi';

const defaultPrefs: WorkspacePreferences = {
  auto_review_drafts: false,
  min_severity: 'info',
  notify_on_complete: true,
  notify_on_failure: true,
};

export default function SettingsPage() {
  const account = useAccount();
  const [prefs, setPrefs] = useState<WorkspacePreferences>(defaultPrefs);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [keyStatus, setKeyStatus] = useState<LLMKeyStatus>({
    configured: false,
    provider: null,
    last4: null,
  });
  const [keyProvider, setKeyProvider] = useState<LLMProvider>('gemini');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [keySaving, setKeySaving] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState('');
  const [keyError, setKeyError] = useState('');

  useEffect(() => {
    let active = true;
    getWorkspaceSettings().then(
      (loaded) => {
        if (active) setPrefs(loaded);
      },
      () => {}
    );
    getLlmKeyStatus().then(
      (status) => {
        if (!active) return;
        setKeyStatus(status);
        if (status.provider) setKeyProvider(status.provider);
      },
      () => {}
    );
    return () => {
      active = false;
    };
  }, []);

  const handleSaveKey = async () => {
    setKeySaving(true);
    setKeyFeedback('');
    setKeyError('');
    try {
      const saved = await saveLlmKey({ provider: keyProvider, api_key: apiKeyInput.trim() });
      setKeyStatus(saved);
      setApiKeyInput('');
      setKeyFeedback('API key saved securely.');
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'Could not save API key.');
    } finally {
      setKeySaving(false);
    }
  };

  const handleDeleteKey = async () => {
    setKeySaving(true);
    setKeyFeedback('');
    setKeyError('');
    try {
      await deleteLlmKey();
      setKeyStatus({ configured: false, provider: null, last4: null });
      setKeyFeedback('API key removed.');
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'Could not remove API key.');
    } finally {
      setKeySaving(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback('');
    setError('');
    try {
      const saved = await saveWorkspaceSettings(prefs);
      setPrefs(saved);
      setFeedback('Preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-full bg-black px-5 py-8 text-white md:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#9a9a9a]">
          [ 06 ] Workspace configuration
        </p>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.6rem)] font-medium leading-[1.08] tracking-[-0.04em] text-white">
          Settings
        </h1>
        <p className="mt-2 text-sm text-[#9a9a9a]">
          Tune how CodeSense works with your team and your repositories.
        </p>

        <div className="mt-8 grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="Settings sections" className="space-y-1">
            {[
              { label: 'Account', icon: UserRound, current: true },
              { label: 'GitHub integration', icon: Github, current: false },
              { label: 'Review behavior', icon: Bot, current: false },
              { label: 'Notifications', icon: Bell, current: false },
            ].map(({ label, icon: Icon, current }) => (
              <a
                key={label}
                href={`#${label.toLowerCase().replaceAll(' ', '-')}`}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs transition-colors ${current ? 'bg-white/[0.08] font-medium text-white' : 'text-[#9a9a9a] hover:bg-white/[0.04] hover:text-white'}`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
                {current && (
                  <ChevronRight className="ml-auto h-3 w-3 text-white/60" aria-hidden="true" />
                )}
              </a>
            ))}
          </nav>

          <div className="space-y-4">
            <section id="account" className="aw-surface p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white/85">
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-medium text-white">Account</h2>
                  <p className="mt-0.5 text-xs text-[#9a9a9a]">
                    GitHub identity and CodeSense workspace.
                  </p>
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.08] bg-[#050505] px-4 py-3.5">
                  <p className="text-[11px] text-white/45">GitHub account</p>
                  {account ? (
                    <a
                      href={account.user.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 block truncate text-xs text-white hover:opacity-80"
                    >
                      {account.user.name || account.user.login}{' '}
                      <span className="text-[#9a9a9a]">(@{account.user.login})</span>
                    </a>
                  ) : (
                    <p className="mt-1 text-xs text-[#9a9a9a]">Unavailable</p>
                  )}
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#050505] px-4 py-3.5">
                  <p className="text-[11px] text-white/45">Workspace</p>
                  <p className="mt-1 truncate text-xs text-white">
                    {account?.workspace.name ?? 'Unavailable'}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-[11px] text-white/45">
                Private email is not requested or stored.
              </p>
            </section>

            <section id="github-integration" className="aw-surface p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white">
                    <Github className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-medium text-white">GitHub integration</h2>
                    <p className="mt-0.5 text-xs text-[#9a9a9a]">
                      Repository access and webhook delivery.
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] text-white/80">
                  GitHub App
                </span>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#050505] px-4 py-3.5">
                <div>
                  <p className="text-xs font-medium text-white">
                    Install and authorize your GitHub App
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#9a9a9a]">
                    Repository access is verified against the signed-in GitHub account.
                  </p>
                </div>
                <Link href="/install" className="text-xs font-medium text-white hover:opacity-80">
                  Connect GitHub →
                </Link>
              </div>
            </section>

            <section id="ai-provider-key" className="aw-surface p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white/85">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-medium text-white">AI Provider Key (BYOK)</h2>
                    <p className="mt-0.5 text-xs text-[#9a9a9a]">
                      Optional: use your own LLM API key, encrypted at rest and scoped to this
                      installation.
                    </p>
                  </div>
                </div>
                {keyStatus.configured && (
                  <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
                    {keyStatus.provider} · ••••{keyStatus.last4}
                  </span>
                )}
              </div>
              <div className="mt-4 space-y-3 rounded-xl border border-white/[0.08] bg-[#050505] p-4">
                <div className="grid gap-3 sm:grid-cols-[160px_minmax(0,1fr)]">
                  <select
                    aria-label="LLM provider"
                    value={keyProvider}
                    onChange={(event) => setKeyProvider(event.target.value as LLMProvider)}
                    className="h-9 rounded-lg border border-white/[0.12] bg-[#0a0a0a] px-2.5 text-xs text-white"
                  >
                    <option value="gemini">Gemini</option>
                    <option value="openai">OpenAI</option>
                    <option value="anthropic">Anthropic</option>
                  </select>
                  <input
                    type="password"
                    autoComplete="off"
                    placeholder={
                      keyStatus.configured
                        ? `Enter new key to replace ••••${keyStatus.last4}`
                        : 'Paste your API key'
                    }
                    value={apiKeyInput}
                    onChange={(event) => setApiKeyInput(event.target.value)}
                    className="h-9 rounded-lg border border-white/[0.12] bg-[#0a0a0a] px-3 text-xs text-white placeholder:text-white/35"
                  />
                </div>
                <p className="text-[11px] text-white/45">
                  Need a free key? Get one from{' '}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-white/80 underline hover:text-white"
                  >
                    Google AI Studio
                  </a>
                  .
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  {keyError && (
                    <span className="text-rose-300" role="alert">
                      {keyError}
                    </span>
                  )}
                  {keyFeedback && (
                    <span className="text-emerald-300" role="status">
                      {keyFeedback}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {keyStatus.configured && (
                    <button
                      type="button"
                      disabled={keySaving}
                      onClick={() => void handleDeleteKey()}
                      className="rounded-lg border border-white/15 px-3 py-2 text-xs text-white/80 hover:bg-white/[0.06] disabled:opacity-50"
                    >
                      Remove key
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={keySaving || apiKeyInput.trim().length < 8}
                    onClick={() => void handleSaveKey()}
                    className="aw-btn-solid h-9 px-3.5 text-xs disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    {keySaving ? 'Saving…' : 'Save key'}
                  </button>
                </div>
              </div>
            </section>

            <section id="review-behavior" className="aw-surface p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white/85">
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-medium text-white">Review behavior</h2>
                    <p className="mt-0.5 text-xs text-[#9a9a9a]">
                      Choose when CodeSense comments on pull requests.
                    </p>
                  </div>
                </div>
                <Link
                  href="/settings/rules"
                  aria-label="Configure review rules"
                  className="text-white/50 hover:text-white"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-4 space-y-3 rounded-xl border border-white/[0.08] bg-[#050505] p-4">
                <label className="flex items-center justify-between gap-3 text-xs text-white/85">
                  <span>Automatically review draft pull requests</span>
                  <input
                    type="checkbox"
                    checked={prefs.auto_review_drafts}
                    onChange={(event) =>
                      setPrefs((c) => ({ ...c, auto_review_drafts: event.target.checked }))
                    }
                    className="h-4 w-4 accent-white"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 text-xs text-white/85">
                  <span>Minimum finding severity</span>
                  <select
                    value={prefs.min_severity}
                    onChange={(event) =>
                      setPrefs((c) => ({
                        ...c,
                        min_severity: event.target.value as WorkspacePreferences['min_severity'],
                      }))
                    }
                    className="h-8 rounded-lg border border-white/[0.12] bg-[#0a0a0a] px-2.5 text-xs text-white"
                  >
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="error">Error</option>
                  </select>
                </label>
              </div>
              <Link
                href="/repositories"
                className="mt-3 inline-flex text-xs font-medium text-white/80 hover:text-white"
              >
                Manage repository settings →
              </Link>
            </section>

            <section id="notifications" className="aw-surface p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-white/85">
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-medium text-white">Notifications</h2>
                  <p className="mt-0.5 text-xs text-[#9a9a9a]">
                    Stay in the loop without adding noise.
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-3 rounded-xl border border-white/[0.08] bg-[#050505] p-4">
                <label className="flex items-center justify-between gap-3 text-xs text-white/85">
                  <span>Notify when a review completes</span>
                  <input
                    type="checkbox"
                    checked={prefs.notify_on_complete}
                    onChange={(event) =>
                      setPrefs((c) => ({ ...c, notify_on_complete: event.target.checked }))
                    }
                    className="h-4 w-4 accent-white"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 text-xs text-white/85">
                  <span>Notify when a review fails</span>
                  <input
                    type="checkbox"
                    checked={prefs.notify_on_failure}
                    onChange={(event) =>
                      setPrefs((c) => ({ ...c, notify_on_failure: event.target.checked }))
                    }
                    className="h-4 w-4 accent-white"
                  />
                </label>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  {error && (
                    <span className="text-rose-300" role="alert">
                      {error}
                    </span>
                  )}
                  {feedback && (
                    <span className="text-emerald-300" role="status">
                      {feedback}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="aw-btn-solid h-9 px-3.5 text-xs disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  {saving ? 'Saving…' : 'Save preferences'}
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
