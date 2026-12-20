import type { AnalyticsData } from '@/types/analytics';

const days = Array.from({ length: 90 }, (_, index) => {
  const date = new Date(Date.UTC(2026, 11, 20 - index));
  return {
    date: date.toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' }),
    hours: 17 + ((index * 7) % 16),
    detected: 2 + ((index * 3) % 9),
    total: 7 + ((index * 5) % 12),
    accuracy: 82 + ((index * 7) % 16),
    reviews: 13 + ((index * 5) % 24),
  };
});

export const mockAnalytics: AnalyticsData = {
  cycleTime: days.map(({ date, hours }) => ({ date, hours })),
  defectDetection: days.map(({ date, detected, total }) => ({ date, detected, total })),
  aiAccuracy: days.map(({ date, accuracy }) => ({ date, accuracy })),
  reviewVolume: days.map(({ date, reviews }) => ({ date, reviews })),
  severityBreakdown: [
    { severity: 'Critical', count: 8 },
    { severity: 'Warning', count: 24 },
    { severity: 'Informational', count: 51 },
  ],
};
