import { render, screen } from '@testing-library/react';
import AnalyticsDashboard from '../AnalyticsDashboard';

const mockAnalyticsData = {
  cycleTime: [
    { date: '2024-01-01', hours: 24 },
    { date: '2024-01-02', hours: 18 },
    { date: '2024-01-03', hours: 30 },
  ],
  defectDetection: [
    { date: '2024-01-01', detected: 5, total: 10 },
    { date: '2024-01-02', detected: 8, total: 12 },
    { date: '2024-01-03', detected: 3, total: 8 },
  ],
  aiAccuracy: [
    { date: '2024-01-01', accuracy: 0.85 },
    { date: '2024-01-02', accuracy: 0.9 },
    { date: '2024-01-03', accuracy: 0.88 },
  ],
};

describe('AnalyticsDashboard', () => {
  it('renders without crashing', () => {
    render(<AnalyticsDashboard />);
    expect(screen.getByRole('heading', { name: 'Review analytics' })).toBeInTheDocument();
    expect(screen.getByText(/No sample charts or summary values are displayed/)).toBeInTheDocument();
  });

  it('shows cycle time chart', () => {
    render(<AnalyticsDashboard data={mockAnalyticsData} />);
    expect(screen.getByText('Average review duration')).toBeInTheDocument();
  });

  it('shows defect detection chart', () => {
    render(<AnalyticsDashboard data={mockAnalyticsData} />);
    expect(screen.getByText('Issues detected by severity')).toBeInTheDocument();
  });

  it('shows AI accuracy chart', () => {
    render(<AnalyticsDashboard data={mockAnalyticsData} />);
    expect(screen.getByText('AI review accuracy')).toBeInTheDocument();
  });

  it('shows date range picker', () => {
    render(<AnalyticsDashboard data={mockAnalyticsData} />);
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('shows export button', () => {
    render(<AnalyticsDashboard data={mockAnalyticsData} />);
    expect(screen.getByRole('button', { name: /export/i })).toBeInTheDocument();
  });
});