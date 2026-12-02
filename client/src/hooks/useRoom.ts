import { useEffect, useMemo, useRef, useState } from 'react';
import type { RoomSnapshot, Selection } from '../../../shared/protocol';
import { RoomConnection, type ConnectionStatus } from '../lib/roomConnection';

const EMPTY: RoomSnapshot = { participants: [], users: {}, revealed: false };

export function useRoom(wsUrl: string | null) {
  const [snapshot, setSnapshot] = useState<RoomSnapshot>(EMPTY);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const conn = useRef<RoomConnection | null>(null);
  // Kept here too, so a join made before the server URL loads is not lost.
  const roomId = useRef<string | null>(null);
  const name = useRef('');

  useEffect(() => {
    if (!wsUrl) return;
    const c = new RoomConnection({ url: wsUrl, onSnapshot: setSnapshot, onStatus: setStatus });
    conn.current = c;
    if (name.current) c.setName(name.current);
    if (roomId.current) c.join(roomId.current);
    return () => {
      c.close();
      conn.current = null;
    };
  }, [wsUrl]);

  const actions = useMemo(() => ({
    join: (id: string) => { roomId.current = id; conn.current?.join(id); },
    setName: (userId: string) => { name.current = userId; conn.current?.setName(userId); },
    vote: (userId: string, selection: Selection) => conn.current?.vote(userId, selection) ?? false,
    reveal: () => conn.current?.reveal() ?? false,
    reset: () => conn.current?.reset() ?? false,
  }), []);

  return { snapshot, status, ...actions };
}
