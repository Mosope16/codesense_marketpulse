'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { AlignJustify, Columns2, FileCode2, MessageSquare, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ReviewComment } from '@/types/diff';
import type { ReviewFile } from '@/types/review';

type DiffMode = 'unified' | 'split';

type DiffViewerProps = {
  file: ReviewFile;
  comments: ReviewComment[];
  selectedCommentId?: string;
  onCommentClick: (comment: ReviewComment) => void;
};

function DiffLineRow({
  line,
  comments,
  mode,
  selectedCommentId,
  selectedMarkerRef,
  onCommentClick,
}: {
  line: ReviewFile['diff']['chunks'][number]['lines'][number];
  comments: ReviewComment[];
  mode: DiffMode;
  selectedCommentId?: string;
  selectedMarkerRef: RefObject<HTMLButtonElement>;
  onCommentClick: (comment: ReviewComment) => void;
}) {
  const isAdded = line.type === 'add';
  const isRemoved = line.type === 'remove';
  const lineComments = comments.filter((comment) => {
    const lineNumber = comment.side === 'left' ? line.oldLineNumber : line.newLineNumber;
    return lineNumber === comment.lineNumber;
  });
  const markClass = isAdded
    ? 'bg-[#15251f] text-[#89d6a8]'
    : isRemoved
      ? 'bg-[#2b1b1e] text-[#f09aa0]'
      : 'text-[#718092]';

  const codeCell = (number: number | undefined, side: 'old' | 'new') => (
    <div className={cn(
      'group relative flex min-h-7 min-w-0 items-start',
      side === 'old' && isRemoved && 'bg-[#2b1b1e]',
      side === 'new' && isAdded && 'bg-[#15251f]',
      side === 'old' && isAdded && 'bg-[#101718]',
      side === 'new' && isRemoved && 'bg-[#1a1518]',
      lineComments.length > 0 && 'ring-1 ring-inset ring-indigo-400/40',
    )}>
      <span className="w-12 shrink-0 select-none pr-3 text-right font-mono text-[11px] leading-7 text-[#596675]">
        {number ?? ''}
      </span>
      <span
        className={cn(
          'w-5 shrink-0 select-none text-center font-mono text-xs leading-7',
          (side === 'new' && isAdded || side === 'old' && isRemoved) && 'text-current',
          !(side === 'new' && isAdded || side === 'old' && isRemoved) && 'text-[#556273]',
        )}
      >
        {side === 'new' && isAdded ? '+' : side === 'old' && isRemoved ? '−' : ' '}
      </span>
      <code className={cn(
        'min-w-0 flex-1 overflow-x-auto whitespace-pre px-2 font-mono text-[12px] leading-7 text-[#c5ceda]',
        (side === 'old' && isRemoved || side === 'new' && isAdded) && 'text-current',
      )}>
        {(line.type === 'context' || side === 'old' && isRemoved || side === 'new' && isAdded) ? line.content || ' ' : ''}
      </code>
      {side === 'new' && lineComments.length > 0 && (
        <div className="absolute right-2 top-1 z-10 flex gap-1">
          {lineComments.map((comment) => (
            <button
              key={comment.id}
              ref={selectedCommentId === comment.id ? selectedMarkerRef : undefined}
              type="button"
              onClick={() => onCommentClick(comment)}
              className={cn(
                'rounded-md border p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400',
                comment.severity === 'critical' && 'border-rose-400/30 bg-[#2b1b1e] text-rose-300 hover:bg-rose-400/20',
                comment.severity === 'warning' && 'border-amber-300/30 bg-[#2b2518] text-amber-200 hover:bg-amber-400/20',
                comment.severity === 'info' && 'border-sky-300/30 bg-[#18242b] text-sky-200 hover:bg-sky-400/20',
                selectedCommentId === comment.id && 'ring-1 ring-indigo-300',
              )}
              aria-label={`Open ${comment.severity} finding at line ${comment.lineNumber}`}
              title={`${comment.severity}: ${comment.message}`}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  );

  if (mode === 'split') {
    return (
      <div className="grid min-w-[640px] grid-cols-2 divide-x divide-[#252d38]">
        {codeCell(line.oldLineNumber, 'old')}
        {codeCell(line.newLineNumber, 'new')}
      </div>
    );
  }

  return (
    <div className={cn('grid min-w-[680px] grid-cols-[48px_48px_24px_minmax(0,1fr)]', markClass)}>
      <span className="select-none pr-3 text-right font-mono text-[11px] leading-7 text-[#596675]">
        {line.oldLineNumber ?? ''}
      </span>
      <span className="select-none pr-3 text-right font-mono text-[11px] leading-7 text-[#596675]">
        {line.newLineNumber ?? ''}
      </span>
      <span className="select-none text-center font-mono text-xs leading-7">
        {isAdded ? '+' : isRemoved ? '−' : ' '}
      </span>
      <div className="relative min-w-0">
        <code className={cn(
          'block min-h-7 overflow-x-auto whitespace-pre px-2 font-mono text-[12px] leading-7',
          isAdded && 'text-[#b3e8c5]',
          isRemoved && 'text-[#f4afb3]',
          !isAdded && !isRemoved && 'text-[#c5ceda]',
        )}>
          {line.content || ' '}
        </code>
        {lineComments.length > 0 && (
          <div className="absolute right-2 top-1 z-10 flex gap-1">
            {lineComments.map((comment) => (
              <button
                key={comment.id}
                ref={selectedCommentId === comment.id ? selectedMarkerRef : undefined}
                type="button"
                onClick={() => onCommentClick(comment)}
                className={cn(
                  'rounded-md border p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400',
                  comment.severity === 'critical' && 'border-rose-400/30 bg-[#2b1b1e] text-rose-300 hover:bg-rose-400/20',
                  comment.severity === 'warning' && 'border-amber-300/30 bg-[#2b2518] text-amber-200 hover:bg-amber-400/20',
                  comment.severity === 'info' && 'border-sky-300/30 bg-[#18242b] text-sky-200 hover:bg-sky-400/20',
                  selectedCommentId === comment.id && 'ring-1 ring-indigo-300',
                )}
                aria-label={`Open ${comment.severity} finding at line ${comment.lineNumber}`}
                title={`${comment.severity}: ${comment.message}`}
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function DiffViewer({
  file,
  comments,
  selectedCommentId,
  onCommentClick,
}: DiffViewerProps) {
  const [mode, setMode] = useState('unified' as DiffMode);
  const selectedMarkerRef = useRef<HTMLButtonElement>(null);
  const fileComments = useMemo(
    () => comments.filter((comment) => comment.filePath === file.path),
    [comments, file.path],
  );
  const lines = useMemo(
    () => file.diff.chunks.flatMap((chunk) => chunk.lines),
    [file.diff.chunks],
  );

  useEffect(() => {
    selectedMarkerRef.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [file.path, selectedCommentId]);

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-[#252d38] bg-[#0e1217] shadow-[0_16px_50px_-36px_rgba(0,0,0,0.9)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252d38] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <FileCode2 className="h-4 w-4 shrink-0 text-indigo-300" aria-hidden="true" />
          <h2 className="truncate font-mono text-xs text-[#d9e0e9]">{file.path}</h2>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 font-mono text-[11px]" aria-label="Change summary">
            <span className="inline-flex items-center gap-1 text-[#89d6a8]"><Plus className="h-3 w-3" aria-hidden="true" />{file.additions}</span>
            <span className="inline-flex items-center gap-1 text-[#f09aa0]"><Minus className="h-3 w-3" aria-hidden="true" />{file.deletions}</span>
            <span className="h-3 border-l border-[#303a47]" />
            <span className="text-[#8290a0]">{fileComments.length} {fileComments.length === 1 ? 'comment' : 'comments'}</span>
          </div>
          <div className="flex rounded-md border border-[#2b3441] bg-[#11161d] p-0.5" aria-label="Diff layout">
            <button
              type="button"
              onClick={() => setMode('unified')}
              aria-pressed={mode === 'unified'}
              aria-label="Unified diff"
              className={cn(
                'rounded p-1.5 text-[#778493] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400',
                mode === 'unified' && 'bg-[#252c38] text-indigo-200',
              )}
            >
              <AlignJustify className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setMode('split')}
              aria-pressed={mode === 'split'}
              aria-label="Split diff"
              className={cn(
                'rounded p-1.5 text-[#778493] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400',
                mode === 'split' && 'bg-[#252c38] text-indigo-200',
              )}
            >
              <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-b border-[#252d38] bg-[#11161d] px-4 py-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#758292]">Pull Request Review</span>
        <span className="font-mono text-[10px] text-[#657282]">{file.diff.chunks.length} {file.diff.chunks.length === 1 ? 'hunk' : 'hunks'}</span>
      </div>

      {file.diff.isBinary ? (
        <div className="px-5 py-12 text-center text-sm text-[#929eac]">Binary file changes cannot be previewed.</div>
      ) : lines.length > 0 ? (
        <div className="max-h-[calc(100vh-280px)] overflow-auto scrollbar-thin">
          {file.diff.chunks.map((chunk, chunkIndex) => (
            <div key={`${file.path}-${chunkIndex}`}>
              <div className="sticky top-0 z-[1] border-y border-[#222c37] bg-[#151d27] px-4 py-1.5 font-mono text-[10px] text-[#91a1b3]">
                @@ -{chunk.oldStart},{chunk.oldLines} +{chunk.newStart},{chunk.newLines} @@
              </div>
              {chunk.lines.map((line, lineIndex) => (
                <DiffLineRow
                  key={`${chunkIndex}-${lineIndex}`}
                  line={line}
                  comments={fileComments}
                  mode={mode}
                  selectedCommentId={selectedCommentId}
                  selectedMarkerRef={selectedMarkerRef}
                  onCommentClick={onCommentClick}
                />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="px-5 py-12 text-center text-sm text-[#929eac]">This file has no textual changes to display.</div>
      )}
    </section>
  );
}
