export type AnalyticsData = {
  cycleTime: { date: string; hours: number }[];
  defectDetection: { date: string; detected: number; total: number }[];
  aiAccuracy: { date: string; accuracy: number }[];
  reviewVolume?: { date: string; reviews: number }[];
  severityBreakdown?: { severity: string; count: number }[];
};
