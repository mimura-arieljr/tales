import { describe, expect, it } from 'vitest';
import { parseClientMessage } from '../../shared/protocol';

describe('parseClientMessage', () => {
  it('parses a JSON string joinRoom and allows an empty userId', () => {
    expect(parseClientMessage('{"action":"joinRoom","roomId":" sprint-42 ","userId":""}'))
      .toEqual({ action: 'joinRoom', roomId: 'sprint-42', userId: '' });
  });

  it('keeps roomId case', () => {
    expect(parseClientMessage({ action: 'reveal', roomId: 'AbC123' }))
      .toEqual({ action: 'reveal', roomId: 'AbC123' });
  });

  it('rejects roomId shorter than 6 or longer than 32', () => {
    expect(parseClientMessage({ action: 'reveal', roomId: 'abc12' })).toBeNull();
    expect(parseClientMessage({ action: 'reveal', roomId: 'a'.repeat(33) })).toBeNull();
  });

  it('trims userId and normalises story-point strings to numbers', () => {
    expect(parseClientMessage({ action: 'submitSelection', roomId: 'room01', userId: ' Ben ', selection: '5' }))
      .toEqual({ action: 'submitSelection', roomId: 'room01', userId: 'Ben', selection: 5 });
  });

  it('accepts coffee and T-shirt sizes, rejects unknown values', () => {
    expect(parseClientMessage({ action: 'submitSelection', roomId: 'room01', userId: 'Ana', selection: 'coffee' })).not.toBeNull();
    expect(parseClientMessage({ action: 'submitSelection', roomId: 'room01', userId: 'Ana', selection: 'M-Green' })).not.toBeNull();
    expect(parseClientMessage({ action: 'submitSelection', roomId: 'room01', userId: 'Ana', selection: '4' })).toBeNull();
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
