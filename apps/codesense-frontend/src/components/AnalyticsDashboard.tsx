'use client';

import { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ComposedChart,
} from 'recharts';

interface AnalyticsData {
  cycleTime: { date: string; hours: number }[];
  defectDetection: { date: string; detected: number; total: number }[];
  aiAccuracy: { date: string; accuracy: number }[];
}

const MOCK_DATA: AnalyticsData = {
  cycleTime: [
    { date: 'Mon', hours: 24 },
    { date: 'Tue', hours: 18 },
    { date: 'Wed', hours: 30 },
    { date: 'Thu', hours: 22 },
    { date: 'Fri', hours: 26 },
  ],
  defectDetection: [
    { date: 'Mon', detected: 5, total: 10 },
    { date: 'Tue', detected: 8, total: 12 },
    { date: 'Wed', detected: 3, total: 8 },
    { date: 'Thu', detected: 6, total: 10 },
    { date: 'Fri', detected: 4, total: 9 },
  ],
  aiAccuracy: [
    { date: 'Mon', accuracy: 85 },
    { date: 'Tue', accuracy: 90 },
    { date: 'Wed', accuracy: 88 },
    { date: 'Thu', accuracy: 92 },
    { date: 'Fri', accuracy: 87 },
  ],
};

export default function AnalyticsDashboard({ data }: { data?: AnalyticsData } = {}) {
  const analytics = data ?? MOCK_DATA;
  const [range, setRange] = useState('Last 7 days');

  const exportCsv = () => {
    const rows = analytics.cycleTime.map(
      (d, i) =>
        `${d.date},${d.hours},${analytics.defectDetection[i]?.detected ?? 0},${analytics.aiAccuracy[i]?.accuracy ?? 0}`
    );
    const csv = ['date,cycleTimeHours,defectsDetected,aiAccuracy', ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'analytics.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background p-4">
      <h2 className="text-xl font-semibold text-foreground mb-6">Analytics Dashboard</h2>

      <div className="flex items-center gap-4 mb-6">
        <label htmlFor="range-picker" className="text-sm text-muted-foreground">Range:</label>
        <select
          id="range-picker"
          value={range}
          onChange={(e) => setRange(e.target.value)}
          className="border rounded px-2 py-1 text-sm"
        >
          <option value="Last 7 days">Last 7 days</option>
          <option value="Last 30 days">Last 30 days</option>
        </select>
        <button onClick={exportCsv} className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
          Export
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card border rounded-lg p-4">
          <h3 className="text-sm font-medium text-muted-foreground mb-2">Avg Cycle Time</h3>
          <p className="text-2xl font-bold text-foreground">
            {(analytics.cycleTime.reduce((sum, d) => sum + d.hours, 0) / analytics.cycleTime.length).toFixed(0)}h
          </p>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <h3 className="text-sm font-medium text-muted-foreground mb-2">Defects Detected</h3>
          <p className="text-2xl font-bold text-foreground">
            {analytics.defectDetection.reduce((sum, d) => sum + d.detected, 0)}
          </p>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <h3 className="text-sm font-medium text-muted-foreground mb-2">AI Accuracy</h3>
          <p className="text-2xl font-bold text-foreground">
            {Math.round(
              analytics.aiAccuracy.reduce((sum, d) => sum + d.accuracy, 0) / analytics.aiAccuracy.length
            )}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-card border rounded-lg p-4 h-64">
          <h3 className="text-sm font-medium text-muted-foreground mb-2">Cycle Time (hours)</h3>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={analytics.cycleTime}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="hours" stroke="#2563eb" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-card border rounded-lg p-4 h-64">
          <h3 className="text-sm font-medium text-muted-foreground mb-2">Defect Detection</h3>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={analytics.defectDetection}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="detected" stroke="#10b981" fill="#10b981" />
              <Bar dataKey="total" stroke="#94a3b8" fill="#94a3b8" opacity={0.3} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-card border rounded-lg p-4 h-64">
          <h3 className="text-sm font-medium text-muted-foreground mb-2">AI Accuracy (%)</h3>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={analytics.aiAccuracy}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="accuracy" stroke="#7c3aed" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
