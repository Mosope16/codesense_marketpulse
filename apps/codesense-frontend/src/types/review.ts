import type { FileDiff, ReviewComment } from './diff';

export type ReviewStatus = 'awaiting' | 'reviewing' | 'completed' | 'failed';

export type ReviewFile = {
  id: string;
  path: string;
  status: 'added' | 'modified' | 'deleted';
  additions: number;
  deletions: number;
  diff: FileDiff;
};

export type ReviewDetails = {
  id: string;
  prNumber: number;
  title: string;
  repo: string;
  owner: string;
  author: string;
  sourceBranch: string;
  targetBranch: string;
  changedFiles: number;
  addedLines: number;
  deletedLines: number;
  status: ReviewStatus;
  createdAt: string;
  files: ReviewFile[];
  comments: ReviewComment[];
};
