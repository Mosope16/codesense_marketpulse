'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  CircleAlert,
  CircleCheck,
  CircleDot,
  FileCode2,
  GitBranch,
  Info,
  MessageSquare,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { DiffViewer } from '@/components/DiffViewer';
import { cn } from '@/lib/utils';
import { getMockReview } from '@/lib/mockReview';
import type { ReviewComment } from '@/types/diff';
import type { ReviewDetails, ReviewFile, ReviewStatus } from '@/types/review';

type ConnectionState = 'unavailable' | 'connecting' | 'live' | 'reconnecting' | 'error';

const severityConfig = {
  critical: {
    label: 'Critical',
    color: 'text-rose-300',
    badge: 'border-rose-400/20 bg-rose-400/10',
    icon: ShieldAlert,
  },
  warning: {
    label: 'Warning',
    color: 'text-amber-200',
    badge: 'border-amber-300/20 bg-amber-300/10',
    icon: CircleAlert,
  },
  info: {
    label: 'Note',
    color: 'text-sky-200',
    badge: 'border-sky-300/20 bg-sky-300/10',
    icon: Info,
  },
} as const;

const statusConfig: Record<ReviewStatus, { label: string; className: string }> = {
  awaiting: { label: 'Queued', className: 'border-[#3c4552] bg-[#1a2028] text-[#c5ceda]' },
  reviewing: { label: 'Reviewing', className: 'border-indigo-300/20 bg-indigo-400/10 text-indigo-200' },
  completed: { label: 'Complete', className: 'border-emerald-300/20 bg-emerald-400/10 text-emerald-200' },
  failed: { label: 'Needs attention', className: 'border-rose-300/20 bg-rose-400/10 text-rose-200' },
};

function isReviewStatus(value: unknown): value is ReviewStatus {
  return value === 'awaiting' || value === 'reviewing' || value === 'completed' || value === 'failed';
}

function useReviewConnection(
  reviewId: string,
  onStatus: (status: ReviewStatus) => void,
): ConnectionState {
  const [connection, setConnection] = useState<ConnectionState>('unavailable');

  useEffect(() => {
    const endpoint = process.env.NEXT_PUBLIC_WEBSOCKET_URL;
    if (!endpoint) {
      setConnection('unavailable');
      return;
    }

    let active = true;
    let retryCount = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let socket: WebSocket | undefined;
    let stableConnectionTimer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      if (!active) return;
      setConnection(retryCount === 0 ? 'connecting' : 'reconnecting');
      socket = new WebSocket(`${endpoint.replace(/\/$/, '')}/ws/reviews/${encodeURIComponent(reviewId)}`);

      socket.onopen = () => {
        setConnection('live');
        stableConnectionTimer = setTimeout(() => {
          retryCount = 0;
        }, 30000);
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        let payload: unknown;
        try {
          payload = JSON.parse(event.data);
        } catch {
          setConnection('error');
          return;
        }

        if (typeof payload === 'object' && payload !== null && 'status' in payload) {
          const status = Reflect.get(payload, 'status');
          if (isReviewStatus(status)) onStatus(status);
        }
      };

      socket.onerror = () => setConnection('error');
      socket.onclose = () => {
        if (stableConnectionTimer) clearTimeout(stableConnectionTimer);
        if (!active) return;
        retryCount += 1;
        setConnection('reconnecting');
        const delay = Math.min(1000 * 2 ** (retryCount - 1), 30000);
        reconnectTimer = setTimeout(connect, delay);
      };
    };

    connect();
    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (stableConnectionTimer) clearTimeout(stableConnectionTimer);
      socket?.close();
    };
  }, [onStatus, reviewId]);

  return connection;
}

function ConnectionBadge({ state }: { state: ConnectionState }) {
  const labels: Record<ConnectionState, string> = {
    unavailable: 'Live updates off',
    connecting: 'Connecting',
    live: 'Live updates',
    reconnecting: 'Reconnecting',
    error: 'Connection issue',
  };
  const connected = state === 'live';
  const disconnected = state === 'unavailable' || state === 'error';

  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-[#29323e] bg-[#11161d] px-2.5 py-1 text-[11px] text-[#a2adba]">
      <span className={cn(
        'relative flex h-1.5 w-1.5 rounded-full',
        connected ? 'bg-emerald-300' : disconnected ? 'bg-[#596675]' : 'bg-amber-300',
      )}>
        {connected && <span className="absolute inset-0 animate-ping rounded-full bg-emerald-300 opacity-40" />}
      </span>
      {labels[state]}
    </span>
  );
}

function ReviewFinding({
  comment,
  selected,
  resolved,
  onSelect,
  onResolve,
  onDismiss,
}: {
  comment: ReviewComment;
  selected: boolean;
  resolved: boolean;
  onSelect: () => void;
  onResolve: () => void;
  onDismiss: () => void;
}) {
  const config = severityConfig[comment.severity];
  const SeverityIcon = config.icon;

  return (
    <article
      className={cn(
        'group rounded-lg border p-3 transition-colors',
        selected ? 'border-indigo-300/35 bg-[#171d27]' : 'border-[#252d38] bg-[#11161d] hover:border-[#394452]',
        resolved && 'opacity-65',
      )}
    >
      <button type="button" onClick={onSelect} className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className={cn('inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]', config.badge, config.color)}>
            <SeverityIcon className="h-3 w-3" aria-hidden="true" />
            {config.label}
          </span>
          <span className="font-mono text-[10px] text-[#758292]">{Math.round(comment.confidence ?? 0)}% match</span>
        </div>
        <p className="text-[12px] leading-5 text-[#d3dbe5]">{comment.message}</p>
        <span className="mt-2 block truncate font-mono text-[10px] text-[#8190a1]">{comment.filePath}:{comment.lineNumber}</span>
        {comment.suggestion && (
          <span className="mt-3 block rounded-md border border-[#2a3440] bg-[#0c1015] p-2 text-[11px] leading-5 text-[#9eaab8]">
            <span className="mb-1 flex items-center gap-1.5 font-sans text-[10px] font-semibold uppercase tracking-[0.12em] text-indigo-200">
              <Sparkles className="h-3 w-3" aria-hidden="true" /> Suggested direction
            </span>
            {comment.suggestion}
          </span>
        )}
      </button>
      <div className="mt-3 flex items-center justify-between border-t border-[#252d38] pt-2">
        {resolved ? (
          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-200"><Check className="h-3 w-3" aria-hidden="true" /> Resolved</span>
        ) : (
          <button type="button" onClick={onResolve} className="inline-flex items-center gap-1.5 rounded px-1.5 py-1 text-[10px] text-[#8996a5] transition-colors hover:bg-emerald-400/10 hover:text-emerald-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
            <CircleCheck className="h-3 w-3" aria-hidden="true" /> Mark resolved
          </button>
        )}
        <button type="button" onClick={onDismiss} aria-label={`Dismiss ${config.label.toLowerCase()} finding`} className="rounded p-1 text-[#657282] transition-colors hover:bg-rose-400/10 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

function FileRow({
  file,
  selected,
  commentsCount,
  onClick,
}: {
  file: ReviewFile;
  selected: boolean;
  commentsCount: number;
  onClick: () => void;
}) {
  const statusMark = file.status === 'added' ? '+' : file.status === 'deleted' ? '−' : 'M';
  const statusColor = file.status === 'added' ? 'text-emerald-300' : file.status === 'deleted' ? 'text-rose-300' : 'text-[#8492a2]';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'w-full rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400',
        selected ? 'bg-indigo-400/10 text-white' : 'text-[#aab5c2] hover:bg-[#171d25] hover:text-white',
      )}
    >
      <span className="flex items-start gap-2">
        <span className={cn('mt-0.5 w-3 shrink-0 text-center font-mono text-[10px] font-bold', statusColor)}>{statusMark}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-mono text-[10px] leading-5">{file.path.split('/').pop()}</span>
          <span className="block truncate font-mono text-[9px] leading-4 text-[#667382]">{file.path.split('/').slice(0, -1).join('/') || '.'}</span>
        </span>
      </span>
      <span className="mt-1 flex items-center justify-between pl-5 font-mono text-[9px]">
        <span><span className="text-emerald-300">+{file.additions}</span><span className="mx-1.5 text-[#556273]">/</span><span className="text-rose-300">−{file.deletions}</span></span>
        {commentsCount > 0 && <span className="inline-flex items-center gap-1 text-[#8290a0]"><MessageSquare className="h-3 w-3" aria-hidden="true" />{commentsCount}</span>}
      </span>
    </button>
  );
}

function LoadingWorkspace() {
  return (
    <div className="min-h-full animate-pulse bg-[#0b0d10] p-5 md:p-7">
      <div className="mb-6 h-4 w-44 rounded bg-[#1a2028]" />
      <div className="mb-7 h-8 w-2/3 rounded bg-[#1a2028]" />
      <div className="grid gap-4 xl:grid-cols-[230px_minmax(0,1fr)_320px]">
        <div className="h-[620px] rounded-xl border border-[#222a34] bg-[#11161d]" />
        <div className="h-[620px] rounded-xl border border-[#222a34] bg-[#11161d]" />
        <div className="h-[620px] rounded-xl border border-[#222a34] bg-[#11161d]" />
      </div>
    </div>
  );
}

export default function ReviewDetailsPage() {
  const params = useParams<{ reviewId: string }>();
  const reviewId = params?.reviewId ?? 'review-1';
  const [review, setReview] = useState<ReviewDetails | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [selectedFileId, setSelectedFileId] = useState('auth');
  const [selectedCommentId, setSelectedCommentId] = useState<string | undefined>();
  const [fileSearch, setFileSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | ReviewComment['severity']>('all');
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [resolvedIds, setResolvedIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const result = getMockReview(reviewId);
    setReview(result);
    setNotFound(!result);
    setDismissedIds(new Set());
    setResolvedIds(new Set());
    setSelectedCommentId(undefined);
  }, [reviewId]);

  const handleStatusUpdate = useCallback((status: ReviewStatus) => {
    setReview((current) => current ? { ...current, status } : current);
  }, []);
  const connection = useReviewConnection(reviewId, handleStatusUpdate);

  const selectedFile = useMemo(
    () => review?.files.find((file) => file.id === selectedFileId) ?? review?.files[0],
    [review, selectedFileId],
  );
  const visibleFiles = useMemo(
    () => review?.files.filter((file) => file.path.toLowerCase().includes(fileSearch.toLowerCase())) ?? [],
    [fileSearch, review],
  );
  const visibleFindings = useMemo(
    () => review?.comments.filter((comment) => (
      !dismissedIds.has(comment.id) &&
      (severityFilter === 'all' || comment.severity === severityFilter)
    )) ?? [],
    [dismissedIds, review, severityFilter],
  );
  const activeFindings = review?.comments.filter((comment) => !dismissedIds.has(comment.id)) ?? [];
  const severityCounts = {
    critical: activeFindings.filter((comment) => comment.severity === 'critical').length,
    warning: activeFindings.filter((comment) => comment.severity === 'warning').length,
    info: activeFindings.filter((comment) => comment.severity === 'info').length,
  };

  if (notFound) {
    return (
      <div className="min-h-full bg-[#0b0d10] px-5 py-16 text-center text-[#e9edf3]">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">Review unavailable</p>
        <h1 className="mt-3 text-xl font-semibold">This review is not in the preview dataset.</h1>
        <p className="mt-2 text-[11px] text-[#8290a0]">Connect the review API to load a different review ID.</p>
        <Link href="/reviews" className="mt-5 inline-flex rounded-lg border border-[#303a47] bg-[#171d25] px-3 py-2 text-[10px] text-[#d9e0e9] hover:border-indigo-300/40">Return to review queue</Link>
      </div>
    );
  }

  if (!review || !selectedFile) return <LoadingWorkspace />;

  const status = statusConfig[review.status];
  const authorInitials = review.author.slice(0, 2).toUpperCase();

  const selectFinding = (comment: ReviewComment) => {
    setSelectedCommentId(comment.id);
    const file = review.files.find((item) => item.path === comment.filePath);
    if (file) setSelectedFileId(file.id);
  };

  return (
    <div className="min-h-full bg-[#0b0d10] px-4 pb-8 pt-5 text-[#e9edf3] md:px-7 md:pt-7">
      <div className="mx-auto max-w-[1900px]">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[11px] text-[#7d8997]">
            <Link href="/pull-requests" className="inline-flex items-center gap-1.5 transition-colors hover:text-white">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Pull requests
            </Link>
            <span className="text-[#3e4855]">/</span>
            <span className="text-[#cbd3de]">Review #{review.prNumber}</span>
          </nav>
          <ConnectionBadge state={connection} />
        </div>

        <header className="mb-6 border-b border-[#202731] pb-5">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-[#8896a6]">{review.owner}/{review.repo}</span>
                <span className="text-[#46515f]">·</span>
                <span className="font-mono text-xs text-[#768393]">#{review.prNumber}</span>
                <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-medium', status.className)}>{status.label}</span>
              </div>
              <h1 className="max-w-4xl text-xl font-semibold tracking-[-0.035em] text-[#f3f5f8] md:text-[26px]">{review.title}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-[#8793a1]">
                <span className="inline-flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#3b4654] bg-[#1a2028] text-[8px] font-semibold text-[#d1d9e3]">{authorInitials}</span>
                  {review.author}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono"><GitBranch className="h-3 w-3" aria-hidden="true" />{review.sourceBranch}<span className="text-[#526071]">→</span>{review.targetBranch}</span>
                <span className="font-mono">{review.changedFiles} files changed</span>
                <span className="font-mono"><span className="text-emerald-300">+{review.addedLines}</span><span className="mx-1.5 text-[#566272]">/</span><span className="text-rose-300">−{review.deletedLines}</span></span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" disabled className="cursor-not-allowed rounded-lg border border-[#2a333f] bg-[#141920] px-3 py-2 text-[11px] font-medium text-[#718092]" title="Posting reviews to GitHub will be available when the integration is enabled">
                Post review
              </button>
              <button type="button" disabled className="cursor-not-allowed rounded-lg border border-[#343e4b] bg-[#e6eaf0] px-3 py-2 text-[11px] font-semibold text-[#101318] opacity-70" title="GitHub review submission is not enabled in this preview">
                Approve
              </button>
            </div>
          </div>
        </header>

        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[230px_minmax(0,1fr)_326px] 2xl:grid-cols-[250px_minmax(0,1fr)_350px]">
          <aside className="order-2 hidden min-w-0 rounded-xl border border-[#252d38] bg-[#10141a] xl:order-1 xl:block" aria-label="Changed files">
            <div className="flex items-center justify-between border-b border-[#252d38] px-3.5 py-3">
              <div className="flex items-center gap-2">
                <FileCode2 className="h-4 w-4 text-[#8896a6]" aria-hidden="true" />
                <h2 className="text-[11px] font-semibold text-[#d8dfe8]">Changed files</h2>
                <span className="rounded-full bg-[#222a34] px-1.5 py-0.5 font-mono text-[9px] text-[#a1adba]">{review.changedFiles}</span>
              </div>
              <span className="font-mono text-[9px] text-[#667382]">files</span>
            </div>
            <label className="mx-3 mt-3 flex items-center gap-2 rounded-md border border-[#2b3440] bg-[#0c1015] px-2.5 py-2">
              <Search className="h-3.5 w-3.5 text-[#687584]" aria-hidden="true" />
              <span className="sr-only">Search changed files</span>
              <input
                type="search"
                value={fileSearch}
                onChange={(event) => setFileSearch(event.target.value)}
                placeholder="Filter files"
                className="min-w-0 flex-1 bg-transparent font-mono text-[10px] text-[#d7dee8] outline-none placeholder:text-[#657282]"
              />
            </label>
            <div className="px-2 py-3">
              <p className="mb-2 px-2 font-mono text-[9px] uppercase tracking-[0.16em] text-[#657282]">Files in this review</p>
              <div className="space-y-0.5">
                {visibleFiles.map((file) => (
                  <FileRow
                    key={file.id}
                    file={file}
                    selected={file.id === selectedFile.id}
                    commentsCount={review.comments.filter((comment) => comment.filePath === file.path && !dismissedIds.has(comment.id)).length}
                    onClick={() => {
                      setSelectedFileId(file.id);
                      setSelectedCommentId(undefined);
                    }}
                  />
                ))}
                {visibleFiles.length === 0 && <p className="px-2 py-6 text-center text-[10px] text-[#778493]">No files match that search.</p>}
              </div>
            </div>
            <div className="border-t border-[#252d38] px-3.5 py-3">
              <div className="flex items-center justify-between text-[10px] text-[#7b8897]">
                <span>Review progress</span>
                <span className="font-mono text-[#c1cad5]">{resolvedIds.size}/{review.comments.length}</span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#252d38]">
                <div className="h-full rounded-full bg-indigo-300 transition-[width]" style={{ width: `${Math.min(100, (resolvedIds.size / Math.max(1, review.comments.length)) * 100)}%` }} />
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-[9px] text-[#738090]">
                <CircleDot className="h-3 w-3 text-indigo-300" aria-hidden="true" />
                {review.status === 'reviewing' ? 'AI review in progress' : status.label}
              </div>
            </div>
          </aside>

          <main className="order-1 min-w-0 xl:order-2">
            <label className="mb-3 block xl:hidden">
              <span className="mb-1.5 block text-[9px] uppercase tracking-[0.12em] text-[#8290a0]">Reviewing file</span>
              <select
                value={selectedFile.id}
                onChange={(event) => {
                  setSelectedFileId(event.target.value);
                  setSelectedCommentId(undefined);
                }}
                aria-label="Choose a changed file"
                className="h-9 w-full rounded-lg border border-[#2b3440] bg-[#10141a] px-3 font-mono text-[10px] text-[#dce2e9] outline-none focus:border-indigo-300/50 focus:ring-1 focus:ring-indigo-300/20"
              >
                {review.files.map((file) => <option key={file.id} value={file.id}>{file.path}</option>)}
              </select>
            </label>
            <DiffViewer
              file={selectedFile}
              comments={review.comments.filter((comment) => !dismissedIds.has(comment.id))}
              selectedCommentId={selectedCommentId}
              onCommentClick={selectFinding}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] text-[#778493]">
              <span className="inline-flex items-center gap-1.5"><Sparkles className="h-3 w-3 text-indigo-300" aria-hidden="true" /> AI findings are suggestions; review before merging.</span>
              <span className="font-mono">UTF-8 · TypeScript</span>
            </div>
          </main>

          <aside className="order-2 min-w-0 rounded-xl border border-[#252d38] bg-[#10141a] xl:order-3" aria-label="AI review findings">
            <div className="flex items-center justify-between border-b border-[#252d38] px-4 py-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-300" aria-hidden="true" />
                <h2 className="text-[11px] font-semibold text-[#e0e6ee]">CodeSense review</h2>
              </div>
              <span className="rounded-full border border-[#34324a] bg-[#1b1b2b] px-2 py-0.5 text-[9px] text-indigo-200">AI · v2.4</span>
            </div>
            <div className="border-b border-[#252d38] px-4 py-4">
              <p className="text-[10px] leading-5 text-[#99a5b3]">Three findings surfaced across the auth changes. One needs attention before merge.</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {(['critical', 'warning', 'info'] as const).map((severity) => {
                  const config = severityConfig[severity];
                  const SeverityIcon = config.icon;
                  return (
                    <div key={severity} className="rounded-md border border-[#282f39] bg-[#0d1116] px-2 py-2">
                      <span className={cn('flex items-center gap-1 text-[9px] uppercase tracking-[0.09em]', config.color)}>
                        <SeverityIcon className="h-3 w-3" aria-hidden="true" />{config.label}
                      </span>
                      <span className="mt-1 block font-mono text-lg leading-5 text-[#e5e9ef]">{severityCounts[severity]}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="flex gap-1 border-b border-[#252d38] px-3 py-2" role="group" aria-label="Filter findings by severity">
              {(['all', 'critical', 'warning', 'info'] as const).map((filter) => (
                <button
                  type="button"
                  key={filter}
                  onClick={() => setSeverityFilter(filter)}
                  aria-pressed={severityFilter === filter}
                  className={cn(
                    'rounded-md px-2 py-1 text-[9px] capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400',
                    severityFilter === filter ? 'bg-[#252c38] text-[#e8edf4]' : 'text-[#7c8998] hover:bg-[#191f27] hover:text-[#d3dbe5]',
                  )}
                >
                  {filter === 'all' ? `All ${activeFindings.length}` : filter}
                </button>
              ))}
            </div>
            <div className="max-h-[calc(100vh-345px)] space-y-2 overflow-y-auto p-3 scrollbar-thin">
              {visibleFindings.map((comment) => (
                <ReviewFinding
                  key={comment.id}
                  comment={comment}
                  selected={selectedCommentId === comment.id}
                  resolved={resolvedIds.has(comment.id)}
                  onSelect={() => selectFinding(comment)}
                  onResolve={() => setResolvedIds((current) => new Set(current).add(comment.id))}
                  onDismiss={() => {
                    setDismissedIds((current) => new Set(current).add(comment.id));
                    if (selectedCommentId === comment.id) setSelectedCommentId(undefined);
                  }}
                />
              ))}
              {visibleFindings.length === 0 && (
                <div className="rounded-lg border border-dashed border-[#313b48] px-4 py-8 text-center">
                  <CircleCheck className="mx-auto h-5 w-5 text-emerald-300" aria-hidden="true" />
                  <p className="mt-2 text-[11px] font-medium text-[#d3dbe5]">Nothing to review here</p>
                  <p className="mt-1 text-[10px] text-[#788595]">No findings match this filter.</p>
                </div>
              )}
            </div>
            <div className="border-t border-[#252d38] px-4 py-3 text-[9px] leading-4 text-[#6f7c8b]">
              Model output can be incomplete. Confirm each suggestion against the full codebase.
            </div>
          </aside>
        </div>

        <div className="sr-only" aria-live="polite">
          {selectedFile.path} selected. {activeFindings.length} active findings.
        </div>
      </div>
    </div>
  );
}
