import { render, screen } from '@testing-library/react';
import { test, expect } from 'vitest';
import { StreamingChart } from '../src/components/StreamingChart';

const mockData = [
  { timestamp: '2024-01-15T10:00:00Z', open: 190, high: 191, low: 189.5, close: 190.5, volume: 1000000 },
  { timestamp: '2024-01-15T10:01:00Z', open: 190.5, high: 191.2, low: 190, close: 191, volume: 800000 },
];

test('renders streaming chart', () => {
  render(<StreamingChart data={mockData} symbol="AAPL" />);
  expect(screen.getByText('AAPL')).toBeInTheDocument();
  expect(document.querySelector('svg')).toBeInTheDocument();
});
