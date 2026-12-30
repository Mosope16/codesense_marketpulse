'use client';

import { useEffect, useState } from 'react';
import AnalyticsDashboard from '@/components/AnalyticsDashboard';
import { getReviewAnalytics } from '@/lib/reviewApi';
import type { AnalyticsData } from '@/types/analytics';

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getReviewAnalytics().then(
      (result) => {
        if (active) {
          setData({
            cycleTime: result.cycleTime,
            defectDetection: result.defectDetection,
            aiAccuracy: result.aiAccuracy,
            reviewVolume: result.reviewVolume,
            severityBreakdown: result.severityBreakdown,
          });
          setLoading(false);
        }
      },
      (err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Could not load analytics.');
          setLoading(false);
        }
      },
    );
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-full bg-black px-5 pb-12 pt-8 text-xs text-[#9a9a9a] md:px-8">
        Loading review analytics…
      </div>
    );
  }
  if (error) {
    return (
      <div className="min-h-full bg-black px-5 pb-12 pt-8 text-white md:px-8">
        <div className="aw-surface mx-auto max-w-2xl p-8 text-center">
          <p className="text-sm font-medium text-white">Could not load analytics</p>
          <p className="mt-2 text-xs text-[#9a9a9a]">{error}</p>
        </div>
      </div>
    );
  }
  return <AnalyticsDashboard data={data ?? undefined} />;
}
