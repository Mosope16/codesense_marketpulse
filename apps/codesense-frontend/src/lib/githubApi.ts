import type { Repository } from '@/types/repository';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
const GITHUB_API_PATH = '/api/v1/github';

type GitHubRepositoriesResponse = {
  installation_id: number;
  repositories: Repository[];
};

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
    && (value.description === undefined || typeof value.description === 'string');
}

async function githubRequest(path: string, init?: RequestInit): Promise<unknown> {
  if (!API_BASE_URL) {
    throw new Error('NEXT_PUBLIC_API_URL is not configured.');
  }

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
      if (isRecord(body) && typeof body.detail === 'string') detail = body.detail;
    } catch {
      detail = `GitHub request failed (${response.status}).`;
    }
    throw new Error(detail);
  }

  return response.json();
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
    || typeof result.installation_id !== 'number'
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
