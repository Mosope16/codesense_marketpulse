import { useEffect, useRef, useState } from 'react';
import type { Insight, Quote } from '../types/market';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export function usePortfolioWebSocket() {
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [portfolioDelta, setPortfolioDelta] = useState<Record<string, number>>({});
  const [insights, setInsights] = useState<Insight[]>([]);
  const [alerts, setAlerts] = useState<Array<Record<string, unknown>>>([]);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const socketRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(1);

  useEffect(() => {
    let stopped = false;

    const connect = () => {
      if (stopped) return;
      const token = localStorage.getItem('marketpulse_access_token');
      if (!token) {
        setConnectionState('offline');
        return;
      }
      setConnectionState(retryRef.current > 1 ? 'reconnecting' : 'connecting');
      const wsUrl =
        (import.meta.env.VITE_MARKETPULSE_WS_URL as string | undefined) ?? 'ws://localhost:8002';
      const socket = new WebSocket(`${wsUrl}/ws/portfolio?token=${encodeURIComponent(token)}`);
      socketRef.current = socket;

      socket.onopen = () => {
        retryRef.current = 1;
        setConnectionState('connected');
      };

      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(String(event.data));
          if (message.type === 'quote') {
            const last = Number(message.last ?? message.close ?? message.bid ?? 0);
            setQuotes((current) => ({
              ...current,
              [message.symbol]: {
                symbol: message.symbol,
                bid: Number(message.bid ?? last),
                ask: Number(message.ask ?? last),
                last,
                change: Number(message.change ?? 0),
                changePercent: Number(message.changePercent ?? 0),
              },
            }));
          } else if (message.type === 'portfolio_delta') {
            setPortfolioDelta(message);
          } else if (message.type === 'insight') {
            setInsights((current) => [
              {
                id: String(message.id ?? crypto.randomUUID()),
                type: message.insight_type === 'news_synthesis' ? 'news' : 'narrative',
                title: message.title,
                summary: message.summary,
                confidence: Number(message.confidence ?? 0),
                evidence: message.evidence ?? [],
              },
              ...current,
            ]);
          } else if (message.type === 'alert') {
            setAlerts((current) => [message, ...current]);
          }
        } catch {
          // Ignore malformed live events and retain the last known state.
        }
      };

      socket.onclose = () => {
        if (stopped) return;
        setConnectionState('reconnecting');
        const delay = Math.min(1000 * 2 ** (retryRef.current - 1), 30000);
        retryRef.current += 1;
        window.setTimeout(connect, delay);
      };

      socket.onerror = () => socket.close();
    };

    connect();
    return () => {
      stopped = true;
      socketRef.current?.close();
    };
  }, []);

  return { quotes, portfolioDelta, insights, alerts, connectionState };
}
