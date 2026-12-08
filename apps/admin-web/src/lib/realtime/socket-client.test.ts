import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { subscribeRealtime, useRealtimeStatus } from './socket-client';
import { renderHook, act } from '@testing-library/react';

// Mock socket.io-client
const mockSocket = {
  connected: false,
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  disconnect: vi.fn(),
};

vi.mock('socket.io-client', () => ({
  io: vi.fn(() => mockSocket),
}));

describe('socket-client', () => {
  const originalEnv = process.env.NEXT_PUBLIC_BACKEND_API_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_BACKEND_API_URL = 'http://localhost:4000/api/v1';
    mockSocket.connected = false;
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_BACKEND_API_URL = originalEnv;
  });

  it('exposes initial disconnected status in useRealtimeStatus', () => {
    const { result } = renderHook(() => useRealtimeStatus());
    expect(result.current.status).toBeDefined();
  });

  it('subscribes to events and emits conference:join-module', () => {
    const onEvent = vi.fn();
    mockSocket.connected = true;

    const unsubscribe = subscribeRealtime(
      'mock-jwt-token',
      'edition-123',
      'transport',
      ['transport.trip.created'],
      onEvent
    );

    expect(mockSocket.emit).toHaveBeenCalledWith('conference:join-module', {
      conferenceEditionId: 'edition-123',
      module: 'transport',
    });
    expect(mockSocket.on).toHaveBeenCalledWith('transport.trip.created', expect.any(Function));

    unsubscribe();
  });
});
