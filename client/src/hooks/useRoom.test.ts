import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { FakeWebSocket } from '../test/fakeWebSocket';
import { useRoom } from './useRoom';

beforeEach(() => { FakeWebSocket.reset(); vi.stubGlobal('WebSocket', FakeWebSocket); });
afterEach(() => vi.unstubAllGlobals());

describe('useRoom', () => {
  it('joins the room once the server URL arrives, even if join was called first', () => {
    const { result, rerender } = renderHook(({ url }) => useRoom(url), { initialProps: { url: null as string | null } });
    act(() => { result.current.join('room01'); result.current.setName('Ana'); });
    rerender({ url: 'ws://test' });
    act(() => FakeWebSocket.latest().serverOpen());
    expect(FakeWebSocket.latest().sent).toEqual([{ action: 'joinRoom', roomId: 'room01', userId: 'Ana' }]);
  });
});
