import { useEffect, useMemo, useRef, useState } from 'react';
import type { RoomSnapshot, Selection } from '../../../shared/protocol';
import { RoomConnection, type ConnectionStatus } from '../lib/roomConnection';

const EMPTY: RoomSnapshot = { participants: [], users: {}, revealed: false };

export function useRoom(wsUrl: string | null) {
  const [snapshot, setSnapshot] = useState<RoomSnapshot>(EMPTY);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const conn = useRef<RoomConnection | null>(null);

  useEffect(() => {
    if (!wsUrl) return;
    const c = new RoomConnection({ url: wsUrl, onSnapshot: setSnapshot, onStatus: setStatus });
    conn.current = c;
    return () => {
      c.close();
      conn.current = null;
    };
  }, [wsUrl]);

  const actions = useMemo(() => ({
    join: (roomId: string) => conn.current?.join(roomId),
    setName: (userId: string) => conn.current?.setName(userId),
    vote: (userId: string, selection: Selection) => conn.current?.vote(userId, selection) ?? false,
    reveal: () => conn.current?.reveal() ?? false,
    reset: () => conn.current?.reset() ?? false,
  }), []);

  return { snapshot, status, ...actions };
}
