import { useEffect, useMemo, useRef, useState } from 'react';
import type { RoomSnapshot, Scale, Selection } from '../../../shared/protocol';
import { RoomConnection, type ConnectionStatus } from '../lib/roomConnection';

export const EMPTY_SNAPSHOT: RoomSnapshot = {
  participants: [], users: {}, revealed: false, scale: 'fibonacci',
  ticket: null, accepted: null, roundStartedAt: null, revealedAt: null,
};

export function useRoom(wsUrl: string | null) {
  const [snapshot, setSnapshot] = useState<RoomSnapshot>(EMPTY_SNAPSHOT);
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
    leave: () => { roomId.current = null; conn.current?.leave(); setSnapshot(EMPTY_SNAPSHOT); },
    setName: (userId: string) => { name.current = userId; conn.current?.setName(userId); },
    vote: (userId: string, selection: Selection) => conn.current?.vote(userId, selection) ?? false,
    reveal: () => conn.current?.reveal() ?? false,
    reset: () => conn.current?.reset() ?? false,
    setTicket: (url: string | null) => conn.current?.setTicket(url) ?? false,
    accept: (value: Selection) => conn.current?.accept(value) ?? false,
    setScale: (scale: Scale) => conn.current?.setScale(scale) ?? false,
  }), []);

  return { snapshot, status, ...actions };
}
