export interface Candle {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Quote {
  symbol: string;
  bid: number;
  ask: number;
  last: number;
  change: number;
  changePercent: number;
}

export interface Position {
  id: string;
  symbol: string;
  qty: number;
  avgCost: number;
  currentPrice: number;
  marketValue: number;
  pnl: number;
  pnlPercent: number;
  dayChange: number;
  sparkline: number[];
}

export interface Insight {
  id: string;
  type: 'news' | 'anomaly' | 'narrative' | 'earnings';
  title: string;
  summary: string;
  confidence: number;
  evidence: Array<{ title: string; url: string }>;
}
