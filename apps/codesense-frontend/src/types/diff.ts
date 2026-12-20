export type DiffLine = {
  type: 'add' | 'remove' | 'context';
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
};

export type DiffChunk = {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
};

export type FileDiff = {
  filePath: string;
  oldPath?: string;
  newPath?: string;
  isNew: boolean;
  isDeleted: boolean;
  isBinary: boolean;
  chunks: DiffChunk[];
};

export type ReviewComment = {
  id: string;
  filePath: string;
  lineNumber: number;
  side: 'left' | 'right';
  severity: 'critical' | 'warning' | 'info';
  message: string;
  suggestion?: string;
  author: 'ai' | 'human';
  createdAt: string;
  confidence?: number;
};