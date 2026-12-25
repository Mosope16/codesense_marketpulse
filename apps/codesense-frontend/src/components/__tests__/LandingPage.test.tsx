import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import LandingPage from '@/components/LandingPage';
import * as githubApi from '@/lib/githubApi';

jest.mock('@/lib/githubApi', () => {
  const actual = jest.requireActual('@/lib/githubApi');
  return {
    __esModule: true,
    ...actual,
    beginGitHubSignIn: jest.fn(),
  };
});

describe('LandingPage', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    });
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
    jest.restoreAllMocks();
  });

  it('rotates the hero headline and slide indicator via controls', () => {
    render(<LandingPage />);

    expect(
      screen.getByRole('heading', { level: 1, name: /Catch every bug/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));

    expect(
      screen.getByRole('heading', { level: 1, name: /Review every PR/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('02 / PERFORMANCE')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Show Privacy First slide' }));

    expect(
      screen.getByRole('heading', { level: 1, name: /Connect GitHub/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('05 / ACCESS')).toBeInTheDocument();
  });

  it('switches interactive demo tabs and updates the code diff preview', () => {
    render(<LandingPage />);

    expect(screen.getByText('Security Vulnerability Check')).toBeInTheDocument();

    const demoTabs = screen.getByRole('tablist', { name: 'CodeSense review examples' });
    fireEvent.click(within(demoTabs).getByRole('tab', { name: /Performance/i }));

    expect(screen.getByText('N+1 Database Query in Loop')).toBeInTheDocument();
    expect(screen.getByText('app/services/reviews.py:24')).toBeInTheDocument();
  });

  it('renders privacy steps cleanly and omits leftover MarketPulse copy', () => {
    render(<LandingPage />);

    expect(
      screen.getByText('GitHub sign-in verifies identity only'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('OAuth tokens stay server-side and are never returned to the browser'),
    ).toBeInTheDocument();

    expect(screen.queryByText(/Live portfolio updates/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Scenario analysis/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/portfolio performance/i)).not.toBeInTheDocument();
  });

  it('surfaces an error message when GitHub sign-in fails to start', async () => {
    (githubApi.beginGitHubSignIn as jest.Mock).mockRejectedValue(
      new Error('OAuth service unavailable'),
    );

    render(<LandingPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'OAuth service unavailable',
      );
    });
  });

  it('shows a cancellation notice when redirected back with auth_error', () => {
    window.history.pushState({}, '', '/?auth_error=authorization_denied');

    render(<LandingPage />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'GitHub sign-in was cancelled. You can try again whenever you are ready.',
    );
  });
});
