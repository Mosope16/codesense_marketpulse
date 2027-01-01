import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePortfolioWebSocket } from '../src/hooks/usePortfolioWebSocket';

class FakeWebSocket {
  static instances: FakeWebSocket[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  url: string;
  close = vi.fn();

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }
}

describe('usePortfolioWebSocket', () => {
  afterEach(() => {
    FakeWebSocket.instances = [];
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('stays offline without opening a socket when no token is stored', () => {
    vi.stubGlobal('WebSocket', FakeWebSocket);
    const { result } = renderHook(() => usePortfolioWebSocket());

    expect(FakeWebSocket.instances).toHaveLength(0);
    expect(result.current.connectionState).toBe('offline');
  });

  it('connects with the stored token and ingests quote events', () => {
    localStorage.setItem('marketpulse_access_token', 'jwt-token-123');
    vi.stubGlobal('WebSocket', FakeWebSocket);

    const { result } = renderHook(() => usePortfolioWebSocket());
    expect(FakeWebSocket.instances).toHaveLength(1);
    const socket = FakeWebSocket.instances[0];
    expect(socket.url).toContain('token=jwt-token-123');

    act(() => {
      socket.onopen?.();
      socket.onmessage?.(
        new MessageEvent('message', {
          data: JSON.stringify({
            type: 'quote',
            symbol: 'AAPL',
            bid: '190.10',
            ask: '190.30',
            last: '190.20',
          }),
        })
      );
    });

    expect(result.current.connectionState).toBe('connected');
    expect(result.current.quotes.AAPL).toMatchObject({
      symbol: 'AAPL',
      bid: 190.1,
      ask: 190.3,
      last: 190.2,
    });
  });
});
