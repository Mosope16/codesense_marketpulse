import {
  beginGitHubSignIn,
  getCodeSenseAccount,
  getGitHubRepositories,
} from '@/lib/githubApi';

const originalFetch = global.fetch;
const fetchMock = jest.fn();

describe('getGitHubRepositories', () => {
  beforeEach(() => {
    global.fetch = fetchMock;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    fetchMock.mockReset();
  });

  it('accepts repositories with no description', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        installation_id: 789,
        repositories: [
          {
            id: '123',
            name: 'codesense',
            owner: 'acme',
            description: null,
            defaultBranch: 'main',
            visibility: 'private',
            lastActivity: '',
            automatedReviews: true,
            reviewConfigStatus: 'configured',
            url: 'https://github.com/acme/codesense',
          },
        ],
      }),
    } as Response);

    await expect(getGitHubRepositories()).resolves.toMatchObject({
      installation_id: 789,
      repositories: [{ id: '123', description: null }],
    });
  });
});

describe('GitHub authentication API', () => {
  beforeEach(() => {
    global.fetch = fetchMock;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    fetchMock.mockReset();
  });

  it('starts GitHub authentication with the requested sign-in intent', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ url: 'https://github.com/login/oauth/authorize?state=state' }),
    } as Response);

    await expect(beginGitHubSignIn('signup')).resolves.toContain('github.com/login/oauth/authorize');
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/github/auth/start', expect.objectContaining({
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify({ intent: 'signup' }),
    }));
  });

  it('loads the signed-in GitHub profile and workspace without requesting email', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        user: {
          id: 42,
          login: 'reviewer',
          name: 'Code Reviewer',
          avatar_url: null,
          html_url: 'https://github.com/reviewer',
        },
        workspace: { id: 'workspace-42', name: "reviewer's workspace" },
        github_app_installed: false,
      }),
    } as Response);

    await expect(getCodeSenseAccount()).resolves.toEqual({
      user: {
        id: 42,
        login: 'reviewer',
        name: 'Code Reviewer',
        avatar_url: null,
        html_url: 'https://github.com/reviewer',
      },
      workspace: { id: 'workspace-42', name: "reviewer's workspace" },
      github_app_installed: false,
    });
  });
});
