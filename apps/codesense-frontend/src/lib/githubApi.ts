import type { Repository } from '@/types/repository';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ?? '';
const GITHUB_API_PATH = '/api/v1/github';

type GitHubRepositoriesResponse = {
  installation_id: number | null;
  repositories: Repository[];
};

export type GitHubPullRequest = {
  id: string;
  number: number;
  title: string;
  state: string;
  repoOwner: string;
  repoName: string;
  author: string;
  branch: string;
  baseBranch: string;
  headSha: string;
  draft: boolean;
  updatedAt: string;
  url: string;
};

type GitHubPullRequestsResponse = {
  installation_id: number | null;
  pull_requests: GitHubPullRequest[];
};

export type GitHubAccount = {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string | null;
  html_url: string;
};

export type CodeSenseAccount = {
  user: GitHubAccount;
  workspace: { id: string; name: string };
  github_app_installed: boolean;
};

export class GitHubApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'GitHubApiError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isRepository(value: unknown): value is Repository {
  if (!isRecord(value)) return false;
  return typeof value.id === 'string'
    && typeof value.name === 'string'
    && typeof value.owner === 'string'
    && typeof value.defaultBranch === 'string'
    && (value.visibility === 'public' || value.visibility === 'private')
    && typeof value.lastActivity === 'string'
    && typeof value.automatedReviews === 'boolean'
    && (value.reviewConfigStatus === 'configured'
      || value.reviewConfigStatus === 'not-configured'
      || value.reviewConfigStatus === 'error')
    && typeof value.url === 'string'
    && (value.description === undefined || value.description === null || typeof value.description === 'string');
}

async function githubRequest(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(`${API_BASE_URL}${GITHUB_API_PATH}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let detail = `GitHub request failed (${response.status}).`;
    try {
      const body: unknown = await response.json();
      if (isRecord(body)) {
        if (typeof body.message === 'string') detail = body.message;
        else if (typeof body.detail === 'string') detail = body.detail;
      }
    } catch {
      detail = `GitHub request failed (${response.status}).`;
    }
    throw new GitHubApiError(detail, response.status);
  }

  return response.json();
}

export async function beginGitHubSignIn(intent: 'signin' | 'signup'): Promise<string> {
  const result = await githubRequest('/auth/start', {
    method: 'POST',
    body: JSON.stringify({ intent }),
  });
  if (!isRecord(result) || typeof result.url !== 'string') {
    throw new Error('GitHub API returned an invalid sign-in URL.');
  }
  return result.url;
}

export async function getCodeSenseAccount(): Promise<CodeSenseAccount> {
  const result = await githubRequest('/auth/me');
  if (!isRecord(result) || !isRecord(result.user) || !isRecord(result.workspace)) {
    throw new Error('GitHub API returned an invalid account response.');
  }
  const user = result.user;
  const workspace = result.workspace;
  if (
    typeof user.id !== 'number'
    || typeof user.login !== 'string'
    || (user.name !== null && typeof user.name !== 'string')
    || (user.avatar_url !== null && typeof user.avatar_url !== 'string')
    || typeof user.html_url !== 'string'
    || typeof workspace.id !== 'string'
    || typeof workspace.name !== 'string'
    || typeof result.github_app_installed !== 'boolean'
  ) {
    throw new Error('GitHub API returned an invalid account response.');
  }
  return {
    user: {
      id: user.id,
      login: user.login,
      name: user.name,
      avatar_url: user.avatar_url,
      html_url: user.html_url,
    },
    workspace: { id: workspace.id, name: workspace.name },
    github_app_installed: result.github_app_installed,
  };
}

export async function signOutFromCodeSense(): Promise<void> {
  await githubRequest('/auth/logout', { method: 'POST' });
}

export async function beginGitHubInstallation(): Promise<string> {
  const result = await githubRequest('/install-url');
  if (!isRecord(result) || typeof result.url !== 'string') {
    throw new Error('GitHub API returned an invalid installation URL.');
  }
  return result.url;
}

export async function beginGitHubAuthorization(installationId: number): Promise<string> {
  const result = await githubRequest('/oauth/start', {
    method: 'POST',
    body: JSON.stringify({ installation_id: installationId }),
  });
  if (!isRecord(result) || typeof result.url !== 'string') {
    throw new Error('GitHub API returned an invalid authorization URL.');
  }
  return result.url;
}

export async function getGitHubRepositories(): Promise<GitHubRepositoriesResponse> {
  const result = await githubRequest('/repositories');
  if (
    !isRecord(result)
    || (result.installation_id !== null && typeof result.installation_id !== 'number')
    || !Array.isArray(result.repositories)
    || !result.repositories.every(isRepository)
  ) {
    throw new Error('GitHub API returned an invalid repository response.');
  }
  return {
    installation_id: result.installation_id,
    repositories: result.repositories,
  };
}

export async function saveGitHubRepositoryReviews(repositoryIds: string[]): Promise<void> {
  const ids = repositoryIds.map((id) => Number(id));
  if (ids.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
    throw new Error('GitHub returned an invalid repository ID.');
  }

  await githubRequest('/repositories', {
    method: 'PUT',
    body: JSON.stringify({ repository_ids: ids }),
  });
}

function isPullRequest(value: unknown): value is GitHubPullRequest {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.number === 'number'
    && typeof value.title === 'string'
    && typeof value.state === 'string'
    && typeof value.repoOwner === 'string'
    && typeof value.repoName === 'string'
    && typeof value.author === 'string'
    && typeof value.branch === 'string'
    && typeof value.baseBranch === 'string'
    && typeof value.headSha === 'string'
    && typeof value.draft === 'boolean'
    && typeof value.updatedAt === 'string'
    && typeof value.url === 'string';
}

export async function getGitHubPullRequests(): Promise<GitHubPullRequestsResponse> {
  const result = await githubRequest('/pull-requests');
  if (
    !isRecord(result)
    || (result.installation_id !== null && typeof result.installation_id !== 'number')
    || !Array.isArray(result.pull_requests)
    || !result.pull_requests.every(isPullRequest)
  ) {
    throw new Error('GitHub API returned an invalid pull requests response.');
  }
  return {
    installation_id: result.installation_id,
    pull_requests: result.pull_requests,
  };
}
