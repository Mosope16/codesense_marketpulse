import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as githubApi from '@/lib/githubApi';
import InstallationWizard from '@/components/InstallationWizard';

jest.mock('@/lib/githubApi', () => {
  const actual = jest.requireActual('@/lib/githubApi');
  return {
    __esModule: true,
    ...actual,
    getGitHubRepositories: jest.fn(),
    saveGitHubRepositoryReviews: jest.fn(),
  };
});

const repositories = [
  {
    id: '101',
    name: 'payments',
    owner: 'acme',
    description: 'Payment processing.',
    defaultBranch: 'main',
    visibility: 'private' as const,
    lastActivity: '2026-12-19T10:00:00Z',
    automatedReviews: true,
    reviewConfigStatus: 'configured' as const,
    url: 'https://github.com/acme/payments',
  },
  {
    id: '102',
    name: 'web',
    owner: 'acme',
    description: 'Web application.',
    defaultBranch: 'main',
    visibility: 'public' as const,
    lastActivity: '2026-12-19T10:00:00Z',
    automatedReviews: false,
    reviewConfigStatus: 'not-configured' as const,
    url: 'https://github.com/acme/web',
  },
];

describe('InstallationWizard', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/install');
    jest.restoreAllMocks();
  });

  it('offers the real GitHub App install action', () => {
    render(<InstallationWizard />);

    expect(screen.getByRole('heading', { name: 'Add repositories' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Install CodeSense on GitHub/ })).toBeEnabled();
    expect(screen.queryByText(/preview/i)).not.toBeInTheDocument();
  });

  it('loads the authenticated installation repositories and saves review preferences', async () => {
    window.history.pushState({}, '', '/install?github=connected');
    (githubApi.getGitHubRepositories as jest.Mock).mockResolvedValue({
      installation_id: 789,
      repositories,
    });
    const saveSelection = (githubApi.saveGitHubRepositoryReviews as jest.Mock).mockResolvedValue(undefined);

    render(<InstallationWizard />);

    expect(await screen.findByRole('heading', { name: 'Choose repositories' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /acme\/payments/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /acme\/web/ })).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByRole('button', { name: /acme\/web/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save review setup' }));

    await waitFor(() => expect(saveSelection).toHaveBeenCalledWith(['101', '102']));
    expect(await screen.findByRole('heading', { name: 'Your repositories are ready for review.' })).toBeInTheDocument();
  });

  it('surfaces GitHub API errors instead of showing a successful setup', async () => {
    window.history.pushState({}, '', '/install?github=connected');
    (githubApi.getGitHubRepositories as jest.Mock).mockRejectedValue(new Error('Could not authorize this installation.'));

    render(<InstallationWizard />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not authorize this installation.');
    expect(screen.queryByRole('heading', { name: 'Choose repositories' })).not.toBeInTheDocument();
  });
});
