const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ?? '';
const REVIEW_API_PATH = '/api/v1';

export type ReviewStatus = 'pending' | 'in_progress' | 'completed' | 'failed';
export type ReviewCommentType = 'ai_suggestion' | 'human_comment' | 'inline';

export type ReviewRecord = {
  id: string;
  repo_owner: string;
  repo_name: string;
  pr_number: number;
  commit_sha: string;
  installation_id: number;
  status: ReviewStatus;
  ruleset_id: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

export type ReviewCommentRecord = {
  id: string;
  review_id: string;
  file_path: string;
  line_number: number;
  side: 'LEFT' | 'RIGHT';
  comment_type: ReviewCommentType;
  body: string;
  author: string;
  parent_id: string | null;
  created_at: string;
  updated_at: string;
  github_comment_id: number | null;
  replies: ReviewCommentRecord[];
};

export type ReviewRuleSet = {
  id: string;
  name: string;
  description: string | null;
  rules: Record<string, unknown>;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type CreateReviewRuleSet = {
  name: string;
  description?: string;
  rules: Record<string, unknown>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isReview(value: unknown): value is ReviewRecord {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.repo_owner === 'string' &&
    typeof value.repo_name === 'string' &&
    typeof value.pr_number === 'number' &&
    typeof value.commit_sha === 'string' &&
    typeof value.installation_id === 'number' &&
    (value.status === 'pending' ||
      value.status === 'in_progress' ||
      value.status === 'completed' ||
      value.status === 'failed') &&
    isNullableString(value.ruleset_id) &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string' &&
    isNullableString(value.completed_at)
  );
}

function isReviewComment(value: unknown): value is ReviewCommentRecord {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.review_id === 'string' &&
    typeof value.file_path === 'string' &&
    typeof value.line_number === 'number' &&
    (value.side === 'LEFT' || value.side === 'RIGHT') &&
    (value.comment_type === 'ai_suggestion' ||
      value.comment_type === 'human_comment' ||
      value.comment_type === 'inline') &&
    typeof value.body === 'string' &&
    typeof value.author === 'string' &&
    isNullableString(value.parent_id) &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string' &&
    (typeof value.github_comment_id === 'number' || value.github_comment_id === null) &&
    Array.isArray(value.replies) &&
    value.replies.every(isReviewComment)
  );
}

function isReviewRuleSet(value: unknown): value is ReviewRuleSet {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    isNullableString(value.description) &&
    isRecord(value.rules) &&
    typeof value.is_default === 'boolean' &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
  );
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(`${API_BASE_URL}${REVIEW_API_PATH}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let message = `Review API request failed (${response.status}).`;
    try {
      const body: unknown = await response.json();
      if (isRecord(body)) {
        if (typeof body.message === 'string') message = body.message;
        else if (typeof body.detail === 'string') message = body.detail;
      }
    } catch {
      message = `Review API request failed (${response.status}).`;
    }
    throw new Error(message);
  }

  return response.json();
}

export async function listReviews(): Promise<ReviewRecord[]> {
  const result = await request('/reviews');
  if (!Array.isArray(result) || !result.every(isReview)) {
    throw new Error('Review API returned an invalid reviews response.');
  }
  return result;
}

export async function getReview(reviewId: string): Promise<ReviewRecord> {
  const result = await request(`/reviews/${encodeURIComponent(reviewId)}`);
  if (!isReview(result)) throw new Error('Review API returned an invalid review response.');
  return result;
}

export async function triggerReview(input: {
  repo_owner: string;
  repo_name: string;
  pr_number: number;
  commit_sha: string;
  installation_id: number;
  ruleset_id?: string | null;
}): Promise<ReviewRecord> {
  const result = await request(
    `/repos/${encodeURIComponent(input.repo_owner)}/${encodeURIComponent(input.repo_name)}/prs/${input.pr_number}/review`,
    {
      method: 'POST',
      body: JSON.stringify({
        ...input,
        ruleset_id: input.ruleset_id ?? null,
      }),
    }
  );
  if (!isReview(result)) throw new Error('Review API returned an invalid review response.');
  return result;
}

export async function getReviewWebSocketToken(reviewId: string): Promise<string> {
  const result = await request(`/reviews/${encodeURIComponent(reviewId)}/ws-token`);
  if (!isRecord(result) || typeof result.token !== 'string' || !result.token) {
    throw new Error('Review API returned an invalid WebSocket token response.');
  }
  return result.token;
}

export async function getReviewComments(reviewId: string): Promise<ReviewCommentRecord[]> {
  const result = await request(`/reviews/${encodeURIComponent(reviewId)}/comments`);
  if (!Array.isArray(result) || !result.every(isReviewComment)) {
    throw new Error('Review API returned an invalid comments response.');
  }
  return result;
}

export async function getReviewRuleSets(): Promise<ReviewRuleSet[]> {
  const result = await request('/reviews/rulesets');
  if (!Array.isArray(result) || !result.every(isReviewRuleSet)) {
    throw new Error('Review API returned an invalid rulesets response.');
  }
  return result;
}

export async function createReviewRuleSet(input: CreateReviewRuleSet): Promise<ReviewRuleSet> {
  const result = await request('/reviews/rulesets', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!isReviewRuleSet(result)) throw new Error('Review API returned an invalid ruleset response.');
  return result;
}
