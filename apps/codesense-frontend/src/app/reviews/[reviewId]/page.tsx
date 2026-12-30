'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  CircleDot,
  ExternalLink,
  FileCode2,
} from 'lucide-react';
import {
  getReview,
  getReviewComments,
  getReviewDiff,
  getReviewWebSocketToken,
  updateCommentFeedback,
  type ReviewCommentRecord,
  type ReviewRecord,
  type ReviewStatus,
} from '@/lib/reviewApi';

type ReviewState =
  | { status: 'loading' }
  | { status: 'error'; message: string; notFound: boolean }
  | { status: 'ready'; review: ReviewRecord; comments: ReviewCommentRecord[]; diff: string | null };

type ConnectionState = 'unavailable' | 'connecting' | 'live' | 'reconnecting';

const reviewStatus = {
  pending: { label: 'Queued', style: 'border-white/20 bg-white/[0.05] text-white/80' },
  in_progress: { label: 'In progress', style: 'border-white/30 bg-white/10 text-white' },
  completed: {
    label: 'Completed',
    style: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300',
  },
  failed: { label: 'Failed', style: 'border-rose-400/25 bg-rose-500/10 text-rose-300' },
} satisfies Record<ReviewStatus, { label: string; style: string }>;

const commentTypeLabels = {
  ai_suggestion: 'AI suggestion',
  human_comment: 'Human comment',
  inline: 'Inline comment',
} as const;

function isReviewStatus(value: unknown): value is ReviewStatus {
  return (
    value === 'pending' || value === 'in_progress' || value === 'completed' || value === 'failed'
  );
}

function useReviewConnection(
  reviewId: string,
  onStatus: (status: ReviewStatus) => void
): ConnectionState {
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

    const connect = async () => {
      if (!active) return;
      setConnection(attempts === 0 ? 'connecting' : 'reconnecting');
      let token: string;
      try {
        token = await getReviewWebSocketToken(reviewId);
      } catch {
        if (active) setConnection('unavailable');
        return;
      }
      if (!active) return;
      socket = new WebSocket(
        `${endpoint.replace(/\/$/, '')}/ws/reviews/${encodeURIComponent(reviewId)}?token=${encodeURIComponent(token)}`
      );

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
        reconnectTimer = setTimeout(
          () => {
            void connect();
          },
          Math.min(1000 * 2 ** (attempts - 1), 30000)
        );
      };
    };

    void connect();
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
  const dot =
    state === 'live'
      ? 'bg-emerald-300'
      : state === 'connecting' || state === 'reconnecting'
        ? 'bg-amber-300'
        : 'bg-white/35';
  return (
    <span
      className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#0a0a0a] px-3 py-2 text-[11px] text-[#9a9a9a]"
      role="status"
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {labels[state]}
    </span>
  );
}

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={index}
          className="rounded bg-white/10 px-1 py-0.5 font-mono text-[11px] text-white"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function CommentThread({
  comment,
  depth = 0,
  onFeedback,
}: {
  comment: ReviewCommentRecord;
  depth?: number;
  onFeedback: (commentId: string, feedback: 'accepted' | 'dismissed') => void;
}) {
  return (
    <li
      className="rounded-xl border border-white/[0.08] bg-[#050505] p-3.5"
      style={{ marginLeft: depth ? `${Math.min(depth, 3) * 12}px` : undefined }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-white/75">
          {commentTypeLabels[comment.comment_type]}
        </span>
        <time dateTime={comment.created_at} className="font-mono text-[10px] text-white/40">
          {new Date(comment.created_at).toLocaleString()}
        </time>
      </div>
      <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-white/85">
        {renderInlineMarkdown(comment.body)}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-[#9a9a9a]">
        <span>
          {comment.file_path}:{comment.line_number}
        </span>
        <span>{comment.side === 'RIGHT' ? 'new file' : 'old file'}</span>
        <span>by {comment.author}</span>
      </div>
      {comment.comment_type === 'ai_suggestion' && (
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onFeedback(comment.id, 'accepted')}
            aria-pressed={comment.feedback === 'accepted'}
            className={`rounded-md border px-2 py-1 text-[10.5px] font-medium transition-colors ${
              comment.feedback === 'accepted'
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                : 'border-white/[0.12] bg-white/[0.03] text-white/70 hover:text-white'
            }`}
          >
            Accept
          </button>
          <button
            type="button"
            onClick={() => onFeedback(comment.id, 'dismissed')}
            aria-pressed={comment.feedback === 'dismissed'}
            className={`rounded-md border px-2 py-1 text-[10.5px] font-medium transition-colors ${
              comment.feedback === 'dismissed'
                ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                : 'border-white/[0.12] bg-white/[0.03] text-white/70 hover:text-white'
            }`}
          >
            Dismiss
          </button>
        </div>
      )}
      {comment.replies.length > 0 && (
        <ul className="mt-3 space-y-2 border-l border-white/15 pl-2.5">
          {comment.replies.map((reply) => (
            <CommentThread
              key={reply.id}
              comment={reply}
              depth={depth + 1}
              onFeedback={onFeedback}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

function LoadingReview() {
  return (
    <div className="min-h-full animate-pulse bg-black p-5 md:p-8" aria-label="Loading review">
      <div className="mb-6 h-4 w-44 rounded bg-white/10" />
      <div className="mb-7 h-8 w-2/3 rounded bg-white/10" />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_350px]">
        <div className="aw-surface h-[540px]" />
        <div className="aw-surface h-[540px]" />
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
    Promise.all([
      getReview(reviewId),
      getReviewComments(reviewId),
      getReviewDiff(reviewId).catch(() => null),
    ]).then(
      ([review, comments, diff]) => {
        if (active) setState({ status: 'ready', review, comments, diff });
      },
      (error: unknown) => {
        if (active) {
          const message = error instanceof Error ? error.message : 'Could not load this review.';
          setState({
            status: 'error',
            message,
            notFound: message.toLowerCase().includes('not found'),
          });
        }
      }
    );
    return () => {
      active = false;
    };
  }, [reviewId]);

  const onStatus = useCallback(
    (status: ReviewStatus) => {
      setState((current) =>
        current.status === 'ready' ? { ...current, review: { ...current.review, status } } : current
      );
      if (status === 'completed' && reviewId) {
        Promise.all([getReview(reviewId), getReviewComments(reviewId)]).then(
          ([review, comments]) => {
            setState((current) => ({
              status: 'ready',
              review,
              comments,
              diff: current.status === 'ready' ? current.diff : null,
            }));
          },
          () => {
            // Keep current state if refresh fails; status badge is already updated.
          }
        );
      }
    },
    [reviewId]
  );
  const handleFeedback = useCallback(
    async (commentId: string, feedback: 'accepted' | 'dismissed') => {
      try {
        const updated = await updateCommentFeedback(commentId, feedback);
        const patchComment = (items: ReviewCommentRecord[]): ReviewCommentRecord[] =>
          items.map((item) =>
            item.id === commentId
              ? { ...item, feedback: updated.feedback }
              : { ...item, replies: patchComment(item.replies) }
          );
        setState((current) =>
          current.status === 'ready'
            ? { ...current, comments: patchComment(current.comments) }
            : current
        );
      } catch {
        // Leave existing state unchanged if the API rejects the update.
      }
    },
    []
  );
  const connection = useReviewConnection(reviewId, onStatus);
  const flattenedComments = useMemo(() => {
    if (state.status !== 'ready') return [];
    const flatten = (comments: ReviewCommentRecord[]): ReviewCommentRecord[] =>
      comments.flatMap((comment) => [comment, ...flatten(comment.replies)]);
    return flatten(state.comments);
  }, [state]);

  if (state.status === 'loading') return <LoadingReview />;
  if (state.status === 'error') {
    return (
      <div className="min-h-full bg-black px-5 py-16 text-center text-white">
        <CircleAlert className="mx-auto h-6 w-6 text-amber-300" aria-hidden="true" />
        <p className="mt-4 font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#9a9a9a]">
          {state.notFound ? 'Review unavailable' : 'Could not load review'}
        </p>
        <h1 className="mt-3 text-xl font-medium text-white">
          {state.notFound ? 'This review was not found.' : 'The review API request failed.'}
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-xs text-[#9a9a9a]">{state.message}</p>
        <Link href="/reviews" className="aw-btn-ghost mt-5 h-9 px-4 text-xs">
          Return to reviews
        </Link>
      </div>
    );
  }

  const { review, comments, diff } = state;
  const status = reviewStatus[review.status];
  const pullRequestUrl = `https://github.com/${encodeURIComponent(review.repo_owner)}/${encodeURIComponent(review.repo_name)}/pull/${review.pr_number}`;

  return (
    <div className="min-h-full bg-black px-4 pb-10 pt-6 text-white md:px-8 md:pt-8">
      <div className="mx-auto max-w-[1600px]">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#9a9a9a]">
            <Link
              href="/reviews"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Reviews
            </Link>
            <span className="text-white/25">/</span>
            <span className="text-white">Review #{review.pr_number}</span>
          </nav>
          <ConnectionBadge state={connection} />
        </div>

        <header className="mb-6 flex flex-wrap items-start justify-between gap-5 border-b border-white/[0.08] pb-5">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-white/75">
                {review.repo_owner}/{review.repo_name}
              </span>
              <span className="text-white/25">·</span>
              <span className="font-mono text-xs text-[#9a9a9a]">#{review.pr_number}</span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium ${status.style}`}
              >
                {status.label}
              </span>
            </div>
            <h1 className="text-2xl font-medium tracking-[-0.035em] text-white md:text-[28px]">
              Review for pull request #{review.pr_number}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] text-[#9a9a9a]">
              <span>Commit {review.commit_sha.slice(0, 12)}</span>
              <span>Created {new Date(review.created_at).toLocaleString()}</span>
              {review.completed_at && (
                <span>Completed {new Date(review.completed_at).toLocaleString()}</span>
              )}
            </div>
          </div>
          <a
            href={pullRequestUrl}
            target="_blank"
            rel="noreferrer"
            className="aw-btn-ghost h-9 px-3.5 text-xs"
          >
            Open on GitHub <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </header>

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section className="aw-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <FileCode2 className="h-4 w-4 text-white/60" aria-hidden="true" />
                <h2 className="text-xs font-medium text-white">Code diff</h2>
              </div>
              <span className="font-mono text-[10px] text-[#9a9a9a]">#{review.pr_number}</span>
            </div>
            {diff ? (
              <div className="max-h-[720px] overflow-auto bg-[#050505] py-2 font-mono text-[11.5px] leading-6">
                {diff.split('\n').map((line, idx) => {
                  const tone =
                    line.startsWith('+++') || line.startsWith('---') || line.startsWith('diff ')
                      ? 'text-white/50 bg-white/[0.03]'
                      : line.startsWith('@@')
                        ? 'text-sky-300 bg-sky-500/10'
                        : line.startsWith('+')
                          ? 'text-emerald-200 bg-emerald-500/10'
                          : line.startsWith('-')
                            ? 'text-rose-200 bg-rose-500/10'
                            : 'text-white/80';
                  return (
                    <div key={idx} className={`whitespace-pre px-4 ${tone}`}>
                      {line || ' '}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex min-h-[420px] flex-col items-center justify-center px-6 py-12 text-center">
                <CircleDot className="h-6 w-6 text-white/40" aria-hidden="true" />
                <h3 className="mt-4 text-sm font-medium text-white">Diff could not be loaded</h3>
                <p className="mt-2 max-w-md text-xs leading-6 text-[#9a9a9a]">
                  Inspect the pull request diff directly on GitHub if it is unavailable.
                </p>
                <a
                  href={pullRequestUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-white/80 hover:text-white"
                >
                  Inspect the diff on GitHub{' '}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </section>

          <aside className="aw-surface overflow-hidden" aria-label="Review comments">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <div>
                <h2 className="text-xs font-medium text-white">Review comments</h2>
                <p className="mt-0.5 text-[10.5px] text-[#9a9a9a]">Loaded from the review API</p>
              </div>
              <span className="font-mono text-xs text-white/75">{flattenedComments.length}</span>
            </div>
            {comments.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <CircleCheck className="mx-auto h-5 w-5 text-emerald-300" aria-hidden="true" />
                <p className="mt-3 text-xs text-[#9a9a9a]">
                  No comments have been recorded for this review.
                </p>
              </div>
            ) : (
              <ul className="max-h-[720px] space-y-2 overflow-y-auto p-3.5">
                {comments.map((comment) => (
                  <CommentThread key={comment.id} comment={comment} onFeedback={handleFeedback} />
                ))}
              </ul>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
