'use client';

import { useRealtimeStatus } from '@/lib/realtime/socket-client';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';

export function RealtimeStatusIndicator() {
  const { status, isConnected, isReconnecting } = useRealtimeStatus();

  return (
    <div
      className={`realtime-status-badge realtime-status--${status}`}
      title={
        isConnected
          ? 'Live real-time updates active via Socket.IO'
          : isReconnecting
          ? 'Attempting to reconnect to real-time server...'
          : 'Real-time updates disconnected; data will update on page actions'
      }
      aria-label={`Real-time sync status: ${status}`}
    >
      {isConnected ? (
        <>
          <span className="realtime-dot realtime-dot--live" />
          <Wifi size={13} className="realtime-icon" />
          <span className="realtime-label">Live</span>
        </>
      ) : isReconnecting ? (
        <>
          <RefreshCw size={13} className="realtime-icon realtime-icon--spin" />
          <span className="realtime-label">Reconnecting</span>
        </>
      ) : (
        <>
          <WifiOff size={13} className="realtime-icon" />
          <span className="realtime-label">Offline</span>
        </>
      )}
    </div>
  );
}
