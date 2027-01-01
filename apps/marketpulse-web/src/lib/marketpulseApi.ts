import type { Candle, Insight, Position, Quote } from '../types/market';

const API_BASE = ((import.meta.env.VITE_MARKETPULSE_API_URL as string | undefined) ?? '').replace(
  /\/$/,
  ''
);

function authHeaders(): HeadersInit {
  const token =
    typeof window !== 'undefined' ? window.localStorage.getItem('marketpulse_access_token') : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...authHeaders(),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    throw new Error(`MarketPulse API ${response.status}`);
  }
  return (await response.json()) as T;
}

interface RawPortfolioResponse {
  positions: Array<{
    id: string;
    symbol: string;
    qty: string;
    avg_cost: string;
    current_price: string;
    market_value: string;
    unrealized_pnl: string;
  }>;
}

export async function fetchPortfolio(): Promise<Position[]> {
  const data = await fetchJson<RawPortfolioResponse>('/api/portfolio');
  return data.positions.map((pos) => {
    const qty = Number(pos.qty);
    const avgCost = Number(pos.avg_cost);
    const currentPrice = Number(pos.current_price);
    const marketValue = Number(pos.market_value);
    const pnl = Number(pos.unrealized_pnl);
    const costBasis = qty * avgCost;
    const pnlPercent = costBasis > 0 ? (pnl / costBasis) * 100 : 0;
    return {
      id: pos.id,
      symbol: pos.symbol,
      qty,
      avgCost,
      currentPrice,
      marketValue,
      pnl,
      pnlPercent,
      dayChange: 0,
      sparkline: [avgCost, currentPrice],
    };
  });
}

export async function fetchQuotes(symbols: string[]): Promise<Quote[]> {
  const query = encodeURIComponent(symbols.join(','));
  const data = await fetchJson<Record<string, Record<string, string>>>(
    `/api/market/quotes?symbols=${query}`
  );
  return Object.entries(data).map(([symbol, raw]) => {
    const last = Number(raw.last ?? 0);
    return {
      symbol,
      bid: Number(raw.bid ?? last),
      ask: Number(raw.ask ?? last),
      last,
      change: Number(raw.change ?? 0),
      changePercent: Number(raw.changePercent ?? 0),
    };
  });
}

interface RawInsight {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  evidence_refs: Array<{ title?: string; url?: string }>;
  confidence: number;
}

export async function fetchInsights(): Promise<Insight[]> {
  const rows = await fetchJson<RawInsight[]>('/api/insights');
  return rows.map((row) => ({
    id: row.id,
    type:
      row.type === 'anomaly' || row.type === 'narrative' || row.type === 'earnings'
        ? row.type
        : 'news',
    title: String(row.payload.title ?? row.type),
    summary: String(row.payload.summary ?? ''),
    confidence: Number(row.confidence ?? 0),
    evidence: (row.evidence_refs ?? [])
      .filter((e): e is { title: string; url: string } => Boolean(e.title && e.url))
      .map((e) => ({ title: e.title, url: e.url })),
  }));
}

export interface ApiAlertRule {
  id: string;
  condition_expr: Record<string, unknown>;
  channels: string[];
  cooldown_seconds: number;
  enabled: boolean;
}

export async function fetchAlerts(): Promise<ApiAlertRule[]> {
  return fetchJson<ApiAlertRule[]>('/api/alerts');
}

export async function createAlert(input: {
  condition_expr: Record<string, unknown>;
  channels: string[];
  cooldown_seconds: number;
}): Promise<ApiAlertRule> {
  return fetchJson<ApiAlertRule>('/api/alerts', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteAlert(ruleId: string): Promise<void> {
  const response = await fetch(`${API_BASE}/api/alerts/${encodeURIComponent(ruleId)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error(`MarketPulse API ${response.status}`);
  }
}

export interface ScenarioPercentiles {
  p5: number;
  p50: number;
  p95: number;
}

export async function runScenarioApi(input: {
  portfolio: Array<{ qty: number; avg_cost: number }>;
  shocks: Record<string, number>;
  paths: number;
  horizon_days: number;
}): Promise<ScenarioPercentiles> {
  const created = await fetchJson<{ run_id: string }>('/api/scenarios/run', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  for (let attempt = 0; attempt < 15; attempt += 1) {
    const detail = await fetchJson<{
      status?: string;
      results?: { status?: string; error?: string; percentiles?: ScenarioPercentiles };
    }>(`/api/scenarios/${encodeURIComponent(created.run_id)}`);
    if (detail.status === 'failed' || detail.results?.status === 'failed') {
      throw new Error(detail.results?.error ?? 'Scenario execution failed');
    }
    if (detail.results?.percentiles) {
      return detail.results.percentiles;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 500));
  }
  throw new Error('Scenario timed out before completing');
}

interface RawCandle {
  timestamp: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: number;
}

export async function fetchMarketHistory(
  symbol: string,
  interval: '1m' | '5m' | '1h' | '1d'
): Promise<Candle[]> {
  const range = interval === '1m' || interval === '5m' ? '1d' : interval === '1h' ? '1w' : '1m';
  const rows = await fetchJson<RawCandle[]>(
    `/api/market/history?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}`
  );
  return rows.map((row) => ({
    timestamp: row.timestamp,
    open: Number(row.open),
    high: Number(row.high),
    low: Number(row.low),
    close: Number(row.close),
    volume: Number(row.volume ?? 0),
  }));
}
