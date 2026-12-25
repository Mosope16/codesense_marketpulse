import { fireEvent, render, screen } from '@testing-library/react';
import { DiffViewer } from '../DiffViewer';
import { mockReview } from './fixtures/reviewFixture';

describe('DiffViewer', () => {
  const file = mockReview.files[0];
  const comments = mockReview.comments.filter((comment) => comment.filePath === file.path);
  const onCommentClick = jest.fn();

  beforeEach(() => {
    onCommentClick.mockClear();
  });

  function renderViewer() {
    return render(
      <DiffViewer
        file={file}
        comments={comments}
        onCommentClick={onCommentClick}
      />,
    );
  }

  it('renders the selected file and change summary', () => {
    renderViewer();

    expect(screen.getByText('src/utils/auth.ts')).toBeInTheDocument();
    expect(screen.getByText('Pull Request Review')).toBeInTheDocument();
    expect(screen.getByLabelText('Change summary')).toHaveTextContent('18');
    expect(screen.getByLabelText('Change summary')).toHaveTextContent('5');
    expect(screen.getByLabelText('Change summary')).toHaveTextContent('2 comments');
  });

  it('shows added, removed, and context lines', () => {
    renderViewer();

    expect(screen.getByText(/const secret = process\.env\.JWT_SECRET/)).toBeInTheDocument();
    expect(screen.getByText(/fallback-secret/)).toBeInTheDocument();
    expect(screen.getByText(/import \{ jwtVerify/)).toBeInTheDocument();
  });

  it('opens the selected finding from its inline marker', () => {
    renderViewer();
    fireEvent.click(screen.getByRole('button', { name: 'Open critical finding at line 5' }));

    expect(onCommentClick).toHaveBeenCalledWith(comments[0]);
  });

  it('switches between unified and split diff layouts', () => {
    renderViewer();
    const splitButton = screen.getByRole('button', { name: 'Split diff' });

    fireEvent.click(splitButton);

    expect(splitButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Unified diff' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getAllByText(/fallback-secret/)).toHaveLength(1);
    expect(screen.getAllByText(/const secret = process\.env\.JWT_SECRET/)).toHaveLength(1);
  });
});
