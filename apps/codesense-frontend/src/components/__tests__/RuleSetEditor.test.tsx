import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import RuleSetEditor from '@/components/RuleSetEditor';

const savedRuleset = {
  id: 'ruleset-1',
  name: 'Webhook safety',
  description: 'Check webhook handling.',
  rules: { security: { verifySignature: true } },
  is_default: false,
  created_at: '2026-03-10T12:00:00Z',
  updated_at: '2026-03-10T12:00:00Z',
};

describe('RuleSetEditor', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

  it('loads saved rulesets from the review API', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => [savedRuleset] });
    render(<RuleSetEditor />);

    expect(await screen.findByRole('heading', { name: 'Webhook safety' })).toBeInTheDocument();
    expect(screen.getByText('1 top-level rule entries')).toBeInTheDocument();
  });

  it('shows an honest empty state when no rulesets exist', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => [] });
    render(<RuleSetEditor />);

    expect(await screen.findByText('No rulesets have been saved.')).toBeInTheDocument();
    expect(screen.queryByText('No hardcoded secrets')).not.toBeInTheDocument();
  });

  it('creates a persisted ruleset using the API', async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: true, json: async () => [] })
      .mockResolvedValueOnce({ ok: true, json: async () => savedRuleset });
    render(<RuleSetEditor />);

    fireEvent.click(screen.getByRole('button', { name: 'Create ruleset' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Webhook safety' } });
    fireEvent.change(screen.getByLabelText('Rules JSON'), { target: { value: '{"security":{"verifySignature":true}}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save ruleset' }));

    expect(await screen.findByRole('heading', { name: 'Webhook safety' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Ruleset created and saved to the gateway.');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      name: 'Webhook safety',
      rules: { security: { verifySignature: true } },
    });
  });

  it('rejects invalid JSON without sending a request', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => [] });
    render(<RuleSetEditor />);
    fireEvent.click(screen.getByRole('button', { name: 'Create ruleset' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Invalid ruleset' } });
    fireEvent.change(screen.getByLabelText('Rules JSON'), { target: { value: '{invalid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save ruleset' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Rules must be valid JSON.');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });
});
