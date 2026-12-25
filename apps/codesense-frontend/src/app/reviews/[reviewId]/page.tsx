'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CircleAlert, CircleCheck, CircleDot, ExternalLink, FileCode2 } from 'lucide-react';
import {
  getReview,
  getReviewComments,
  type ReviewCommentRecord,
  type ReviewRecord,
  type ReviewStatus,
} from '@/lib/reviewApi';

type ReviewState =
  | { status: 'loading' }
  | { status: 'error'; message: string; notFound: boolean }
  | { status: 'ready'; review: ReviewRecord; comments: ReviewCommentRecord[] };

type ConnectionState = 'unavailable' | 'connecting' | 'live' | 'reconnecting';

const reviewStatus = {
  pending: { label: 'Queued', style: 'border-[#3c4552] bg-[#1a2028] text-[#c5ceda]' },
  in_progress: { label: 'In progress', style: 'border-indigo-300/20 bg-indigo-400/10 text-indigo-200' },
  completed: { label: 'Completed', style: 'border-emerald-300/20 bg-emerald-400/10 text-emerald-200' },
  failed: { label: 'Failed', style: 'border-rose-300/20 bg-rose-400/10 text-rose-200' },
} satisfies Record<ReviewStatus, { label: string; style: string }>;

const commentTypeLabels = {
  ai_suggestion: 'AI suggestion',
  human_comment: 'Human comment',
  inline: 'Inline comment',
} as const;

function isReviewStatus(value: unknown): value is ReviewStatus {
  return value === 'pending' || value === 'in_progress' || value === 'completed' || value === 'failed';
}

function useReviewConnection(reviewId: string, onStatus: (status: ReviewStatus) => void): ConnectionState {
  const [connection, setConnection] = useState<ConnectionState>('unavailable');

  useEffect(() => {
    const endpoint = process.env.NEXT_PUBLIC_WEBSOCKET_URL;
    if (!endpoint) {
      setConnection('unavailable');
      return;
    }

    let active = true;
    let attempts = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let socket: WebSocket | undefined;

    const connect = () => {
      if (!active) return;
      setConnection(attempts === 0 ? 'connecting' : 'reconnecting');
      socket = new WebSocket(`${endpoint.replace(/\/$/, '')}/ws/reviews/${encodeURIComponent(reviewId)}`);

      socket.onopen = () => {
        attempts = 0;
        if (active) setConnection('live');
      };
      socket.onmessage = (event: MessageEvent<string>) => {
        try {
          const payload: unknown = JSON.parse(event.data);
          if (typeof payload === 'object' && payload !== null && 'status' in payload) {
            const nextStatus: unknown = Reflect.get(payload, 'status');
            if (isReviewStatus(nextStatus)) onStatus(nextStatus);
          }
        } catch {
          // Ignore malformed messages; the REST response remains the source of truth.
        }
      };
      socket.onclose = () => {
        if (!active) return;
        attempts += 1;
        setConnection('reconnecting');
        reconnectTimer = setTimeout(connect, Math.min(1000 * (2 ** (attempts - 1)), 30000));
      };
    };

    connect();
    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [onStatus, reviewId]);

  return connection;
}

function ConnectionBadge({ state }: { state: ConnectionState }) {
  const labels: Record<ConnectionState, string> = {
    unavailable: 'Live updates unavailable',
    connecting: 'Connecting to live updates',
    live: 'Live updates connected',
    reconnecting: 'Reconnecting to live updates',
  };
  const dot = state === 'live' ? 'bg-emerald-300' : state === 'connecting' || state === 'reconnecting' ? 'bg-amber-300' : 'bg-[#657282]';
  return (
    <span className="inline-flex items-center gap-2 rounded-lg border border-[#29323e] bg-[#11161d] px-3 py-2 text-[10px] text-[#9ca8b6]" role="status">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {labels[state]}
    </span>
  );
}

function CommentThread({ comment, depth = 0 }: { comment: ReviewCommentRecord; depth?: number }) {
  return (
    <li className="rounded-lg border border-[#252d38] bg-[#11161d] p-3" style={{ marginLeft: depth ? `${Math.min(depth, 3) * 12}px` : undefined }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[9px] font-medium uppercase tracking-[0.1em] text-indigo-200">{commentTypeLabels[comment.comment_type]}</span>
        <time dateTime={comment.created_at} className="font-mono text-[9px] text-[#718092]">{new Date(comment.created_at).toLocaleString()}</time>
      </div>
      <p className="mt-2 whitespace-pre-wrap text-[11px] leading-5 text-[#c2cbd6]">{comment.body}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9px] text-[#8290a0]">
        <span>{comment.file_path}:{comment.line_number}</span>
        <span>{comment.side === 'RIGHT' ? 'new file' : 'old file'}</span>
        <span>by {comment.author}</span>
      </div>
      {comment.replies.length > 0 && (
        <ul className="mt-3 space-y-2 border-l border-[#303a47] pl-2">
          {comment.replies.map((reply) => <CommentThread key={reply.id} comment={reply} depth={depth + 1} />)}
        </ul>
      )}
    </li>
  );
}

function LoadingReview() {
  return (
    <div className="min-h-full animate-pulse bg-[#0b0d10] p-5 md:p-7" aria-label="Loading review">
      <div className="mb-6 h-4 w-44 rounded bg-[#1a2028]" />
      <div className="mb-7 h-8 w-2/3 rounded bg-[#1a2028]" />
      <div className="grid gap-4 xl:grid-cols-[230px_minmax(0,1fr)_350px]">
        <div className="h-[540px] rounded-xl border border-[#222a34] bg-[#11161d]" />
        <div className="h-[540px] rounded-xl border border-[#222a34] bg-[#11161d]" />
        <div className="h-[540px] rounded-xl border border-[#222a34] bg-[#11161d]" />
      </div>
    </div>
  );
}

export default function ReviewDetailsPage() {
  const params = useParams<{ reviewId: string }>();
  const reviewId = params?.reviewId ?? '';
  const [state, setState] = useState<ReviewState>({ status: 'loading' });

  useEffect(() => {
    if (!reviewId) return;
    let active = true;
    setState({ status: 'loading' });
    Promise.all([getReview(reviewId), getReviewComments(reviewId)]).then(
      ([review, comments]) => {
        if (active) setState({ status: 'ready', review, comments });
      },
      (error: unknown) => {
        if (active) {
          const message = error instanceof Error ? error.message : 'Could not load this review.';
          setState({ status: 'error', message, notFound: message.toLowerCase().includes('not found') });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [reviewId]);

  const onStatus = useCallback((status: ReviewStatus) => {
    setState((current) => current.status === 'ready'
      ? { ...current, review: { ...current.review, status } }
      : current);
  }, []);
  const connection = useReviewConnection(reviewId, onStatus);
  const flattenedComments = useMemo(() => {
    if (state.status !== 'ready') return [];
    const flatten = (comments: ReviewCommentRecord[]): ReviewCommentRecord[] => comments.flatMap((comment) => [comment, ...flatten(comment.replies)]);
    return flatten(state.comments);
  }, [state]);

  if (state.status === 'loading') return <LoadingReview />;
  if (state.status === 'error') {
    return (
      <div className="min-h-full bg-[#0b0d10] px-5 py-16 text-center text-[#e9edf3]">
        <CircleAlert className="mx-auto h-6 w-6 text-amber-200" aria-hidden="true" />
        <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-200">{state.notFound ? 'Review unavailable' : 'Could not load review'}</p>
        <h1 className="mt-3 text-xl font-semibold">{state.notFound ? 'This review was not found.' : 'The review API request failed.'}</h1>
        <p className="mx-auto mt-2 max-w-xl text-[11px] text-[#8290a0]">{state.message}</p>
        <Link href="/reviews" className="mt-5 inline-flex rounded-lg border border-[#303a47] bg-[#171d25] px-3 py-2 text-[10px] text-[#d9e0e9] hover:border-indigo-300/40">Return to reviews</Link>
      </div>
    );
  }

  const { review, comments } = state;
  const status = reviewStatus[review.status];
  const pullRequestUrl = `https://github.com/${encodeURIComponent(review.repo_owner)}/${encodeURIComponent(review.repo_name)}/pull/${review.pr_number}`;

  return (
    <div className="min-h-full bg-[#0b0d10] px-4 pb-8 pt-5 text-[#e9edf3] md:px-7 md:pt-7">
      <div className="mx-auto max-w-[1900px]">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[11px] text-[#7d8997]">
            <Link href="/reviews" className="inline-flex items-center gap-1.5 transition-colors hover:text-white"><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Reviews</Link>
            <span className="text-[#3e4855]">/</span>
            <span className="text-[#cbd3de]">Review #{review.pr_number}</span>
          </nav>
          <ConnectionBadge state={connection} />
        </div>

        <header className="mb-6 flex flex-wrap items-start justify-between gap-5 border-b border-[#202731] pb-5">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-[#8896a6]">{review.repo_owner}/{review.repo_name}</span>
              <span className="text-[#46515f]">·</span>
              <span className="font-mono text-xs text-[#768393]">#{review.pr_number}</span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${status.style}`}>{status.label}</span>
            </div>
            <h1 className="text-xl font-semibold tracking-[-0.035em] text-[#f3f5f8] md:text-[26px]">Review for pull request #{review.pr_number}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[10px] text-[#8793a1]">
              <span>Commit {review.commit_sha.slice(0, 12)}</span>
              <span>Created {new Date(review.created_at).toLocaleString()}</span>
              {review.completed_at && <span>Completed {new Date(review.completed_at).toLocaleString()}</span>}
            </div>
          </div>
          <a href={pullRequestUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-[#303a47] bg-[#171d25] px-3 py-2 text-[10px] font-medium text-[#d9e0e9] transition-colors hover:border-indigo-300/40">
            Open on GitHub <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </header>

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section className="rounded-xl border border-[#252d38] bg-[#10141a]">
            <div className="flex items-center justify-between border-b border-[#252d38] px-4 py-3.5">
              <div className="flex items-center gap-2">
                <FileCode2 className="h-4 w-4 text-[#8896a6]" aria-hidden="true" />
                <h2 className="text-[11px] font-semibold text-[#d8dfe8]">Code diff</h2>
              </div>
              <span className="font-mono text-[9px] text-[#718092]">#{review.pr_number}</span>
            </div>
            <div className="flex min-h-[420px] flex-col items-center justify-center px-6 py-12 text-center">
              <CircleDot className="h-6 w-6 text-[#748296]" aria-hidden="true" />
              <h3 className="mt-4 text-[12px] font-medium text-[#dce2e9]">Diff data is not exposed by the review API</h3>
              <p className="mt-2 max-w-md text-[10px] leading-5 text-[#8290a0]">
                The live review record includes its repository, pull request, commit, and status. File diffs are not part of the current review response.
              </p>
              <a href={pullRequestUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-[10px] text-indigo-200 hover:text-indigo-100">
                Inspect the diff on GitHub <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </section>

          <aside className="rounded-xl border border-[#252d38] bg-[#10141a]" aria-label="Review comments">
            <div className="flex items-center justify-between border-b border-[#252d38] px-4 py-3.5">
              <div>
                <h2 className="text-[11px] font-semibold text-[#d8dfe8]">Review comments</h2>
                <p className="mt-1 text-[9px] text-[#788595]">Loaded from the review API</p>
              </div>
              <span className="font-mono text-[10px] text-[#aeb9c6]">{flattenedComments.length}</span>
            </div>
            {comments.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <CircleCheck className="mx-auto h-5 w-5 text-emerald-200" aria-hidden="true" />
                <p className="mt-3 text-[10px] text-[#aeb9c6]">No comments have been recorded for this review.</p>
              </div>
            ) : (
              <ul className="max-h-[720px] space-y-2 overflow-y-auto p-3">
                {comments.map((comment) => <CommentThread key={comment.id} comment={comment} />)}
              </ul>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
