import { describe, expect, it } from 'vitest';
import { parseClientMessage } from '../../shared/protocol';

describe('parseClientMessage', () => {
  it('parses a JSON string joinRoom and allows an empty userId', () => {
    expect(parseClientMessage('{"action":"joinRoom","roomId":" SPR42 ","userId":""}'))
      .toEqual({ action: 'joinRoom', roomId: 'SPR42', userId: '' });
  });

  it('keeps roomId case', () => {
    expect(parseClientMessage({ action: 'reveal', roomId: 'AbC123' }))
      .toEqual({ action: 'reveal', roomId: 'AbC123' });
  });

  it('accepts 4 to 6 letters or numbers as roomId, nothing else', () => {
    expect(parseClientMessage({ action: 'reveal', roomId: 'ab12' })).toEqual({ action: 'reveal', roomId: 'ab12' });
    expect(parseClientMessage({ action: 'reveal', roomId: 'abc' })).toBeNull();
    expect(parseClientMessage({ action: 'reveal', roomId: 'abc1234' })).toBeNull();
    expect(parseClientMessage({ action: 'reveal', roomId: 'ab-12' })).toBeNull();
    expect(parseClientMessage({ action: 'reveal', roomId: 'HTTP://LOCALHOST:5173/?ROOM=AB12' })).toBeNull();
  });

  it('parses leaveRoom', () => {
    expect(parseClientMessage({ action: 'leaveRoom', roomId: 'room01' })).toEqual({ action: 'leaveRoom', roomId: 'room01' });
  });

  it('trims userId and normalises story-point strings to numbers', () => {
    expect(parseClientMessage({ action: 'submitSelection', roomId: 'room01', userId: ' Ben ', selection: '5' }))
      .toEqual({ action: 'submitSelection', roomId: 'room01', userId: 'Ben', selection: 5 });
  });

  it('accepts 0, ?, coffee and T-shirt sizes, rejects unknown values and the old 34', () => {
    const vote = (selection: unknown) => parseClientMessage({ action: 'submitSelection', roomId: 'room01', userId: 'Ana', selection });
    expect(vote('0')).toMatchObject({ selection: 0 });
    expect(vote('?')).toMatchObject({ selection: '?' });
    expect(vote('coffee')).not.toBeNull();
    expect(vote('M-Green')).not.toBeNull();
    expect(vote('4')).toBeNull();
    expect(vote(34)).toBeNull();
  });

  it('setTicket keeps a valid http(s) link, clears on blank, rejects anything else', () => {
    const ticket = (url: unknown) => parseClientMessage({ action: 'setTicket', roomId: 'room01', url });
    expect(ticket(' https://acme.atlassian.net/browse/PAY-214 '))
      .toEqual({ action: 'setTicket', roomId: 'room01', url: 'https://acme.atlassian.net/browse/PAY-214' });
    expect(ticket('')).toEqual({ action: 'setTicket', roomId: 'room01', url: null });
    expect(ticket('javascript:alert(1)')).toBeNull();
    expect(ticket(42)).toBeNull();
  });

  it('accept takes a numeric or T-shirt value, not ? or coffee', () => {
    const accept = (value: unknown) => parseClientMessage({ action: 'accept', roomId: 'room01', value });
    expect(accept('5')).toEqual({ action: 'accept', roomId: 'room01', value: 5 });
    expect(accept('M-Green')).toEqual({ action: 'accept', roomId: 'room01', value: 'M-Green' });
    expect(accept('?')).toBeNull();
    expect(accept('coffee')).toBeNull();
  });

  it('setScale takes fibonacci or tshirt only', () => {
    expect(parseClientMessage({ action: 'setScale', roomId: 'room01', scale: 'tshirt' }))
      .toEqual({ action: 'setScale', roomId: 'room01', scale: 'tshirt' });
    expect(parseClientMessage({ action: 'setScale', roomId: 'room01', scale: 'powers' })).toBeNull();
  });

  it('rejects setName with empty or 31-char names, bad JSON, unknown actions', () => {
    expect(parseClientMessage({ action: 'setName', roomId: 'room01', userId: '   ' })).toBeNull();
    expect(parseClientMessage({ action: 'setName', roomId: 'room01', userId: 'x'.repeat(31) })).toBeNull();
    expect(parseClientMessage('{nope')).toBeNull();
    expect(parseClientMessage({ action: 'dance', roomId: 'room01' })).toBeNull();
  });

  it('parses ping without a roomId', () => {
    expect(parseClientMessage('{"action":"ping"}')).toEqual({ action: 'ping' });
  });
});
