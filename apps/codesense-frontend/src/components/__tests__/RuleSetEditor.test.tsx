import { fireEvent, render, screen, within } from '@testing-library/react';
import RuleSetEditor from '@/components/RuleSetEditor';

describe('RuleSetEditor', () => {
  it('renders the rule library and prompt preview', () => {
    render(<RuleSetEditor />);

    expect(screen.getByRole('heading', { name: 'Review rules' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'No hardcoded secrets' })).toBeInTheDocument();
    expect(screen.getByText('Prompt preview')).toBeInTheDocument();
  });

  it('creates a custom rule and adds it to the prompt preview', () => {
    render(<RuleSetEditor />);
    fireEvent.click(screen.getByRole('button', { name: 'New rule' }));
    fireEvent.change(screen.getByLabelText('Rule name'), { target: { value: 'Validate webhook signatures' } });
    fireEvent.change(screen.getByLabelText('Reviewer instruction'), { target: { value: 'Verify signatures before processing webhook payloads.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add rule' }));

    expect(screen.getByRole('heading', { name: 'Validate webhook signatures' })).toBeInTheDocument();
    expect(screen.getByText(/Custom rule added/)).toBeInTheDocument();
    expect(screen.getByText(/Verify signatures before processing/)).toBeInTheDocument();
  });

  it('toggles a rule on and off', () => {
    render(<RuleSetEditor />);
    fireEvent.click(screen.getByRole('switch', { name: 'Disable No hardcoded secrets' }));

    expect(screen.getByRole('switch', { name: 'Enable No hardcoded secrets' })).toHaveAttribute('aria-checked', 'false');
  });

  it('filters the library by category', () => {
    render(<RuleSetEditor />);
    fireEvent.click(screen.getByRole('button', { name: 'Performance' }));

    expect(screen.getByRole('heading', { name: 'Bound expensive queries' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'No hardcoded secrets' })).not.toBeInTheDocument();
  });

  it('requires confirmation before deleting a rule', () => {
    render(<RuleSetEditor />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete No hardcoded secrets' }));

    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByText(/Delete “No hardcoded secrets”/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete rule' }));

    expect(screen.queryByRole('heading', { name: 'No hardcoded secrets' })).not.toBeInTheDocument();
  });
});
