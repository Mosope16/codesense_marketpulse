export type WebSocketMessageType =
  | 'connection:init'
  | 'connection:ack'
  | 'connection:error'
  | 'subscription:create'
  | 'subscription:update'
  | 'subscription:delete'
  | 'event:review:progress'
  | 'event:review:complete'
  | 'event:market:tick'
  | 'event:market:insight'
  | 'event:portfolio:update'
  | 'heartbeat'
  | 'error';

export interface WebSocketMessage<T = unknown> {
  type: WebSocketMessageType;
  payload: T;
  requestId?: string;
  timestamp: string;
}

export interface ConnectionInitPayload {
  token: string;
  subscriptions?: string[];
}

export interface ConnectionAckPayload {
  connectionId: string;
  subscriptions: string[];
}

export interface SubscriptionCreatePayload {
  channel: string;
  filters?: Record<string, unknown>;
}

export interface SubscriptionUpdatePayload {
  subscriptionId: string;
  filters?: Record<string, unknown>;
}

export interface SubscriptionDeletePayload {
  subscriptionId: string;
}

export interface HeartbeatPayload {
  timestamp: string;
}

export interface ErrorPayload {
  code: string;
  message: string;
  requestId?: string;
}

export type ClientMessage =
  | WebSocketMessage<ConnectionInitPayload>
  | WebSocketMessage<SubscriptionCreatePayload>
  | WebSocketMessage<SubscriptionUpdatePayload>
  | WebSocketMessage<SubscriptionDeletePayload>
  | WebSocketMessage<HeartbeatPayload>;

export type ServerMessage =
  | WebSocketMessage<ConnectionAckPayload>
  | WebSocketMessage<ErrorPayload>
  | WebSocketMessage<ReviewProgressEvent>
  | WebSocketMessage<ReviewCompleteEvent>
  | WebSocketMessage<MarketTickEvent>
  | WebSocketMessage<MarketInsightEvent>
  | WebSocketMessage<PortfolioUpdateEvent>;

export interface ReviewProgressEvent {
  reviewId: string;
  file: string;
  progress: number;
  status: 'pending' | 'analyzing' | 'complete' | 'error';
  currentChunk?: number;
  totalChunks?: number;
}

export interface ReviewCompleteEvent {
  reviewId: string;
  prNumber: number;
  repo: string;
  summary: {
    totalFiles: number;
    totalIssues: number;
    criticalCount: number;
    warningCount: number;
    infoCount: number;
  };
  url: string;
}

export interface MarketTickEvent {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  timestamp: string;
}

export interface MarketInsightEvent {
  insightId: string;
  type: 'price_alert' | 'news_summary' | 'technical_signal' | 'portfolio_risk';
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'critical';
  symbols: string[];
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export interface PortfolioUpdateEvent {
  portfolioId: string;
  totalValue: number;
  change: number;
  changePercent: number;
  positions: Array<{
    symbol: string;
    quantity: number;
    value: number;
    change: number;
    changePercent: number;
  }>;
  timestamp: string;
}