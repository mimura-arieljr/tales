import { describe, expect, it } from 'vitest';
import { codeFromInput, isRoomCode } from './roomCode';

describe('codeFromInput', () => {
  it('pulls the room code out of a pasted invite link', () => {
    expect(codeFromInput('https://dbo06dca582w5.cloudfront.net/?room=S2FIHX')).toBe('S2FIHX');
    expect(codeFromInput('  http://localhost:5173/?room=ab12cd&x=1 ')).toBe('AB12CD');
  });

  it('a link with no room gives an empty code', () => {
    expect(codeFromInput('https://dbo06dca582w5.cloudfront.net/')).toBe('');
  });

  it('typed codes are upper-cased, stripped to letters and numbers, and cut at 6', () => {
    expect(codeFromInput('ro-om 42')).toBe('ROOM42');
    expect(codeFromInput('abcdefgh')).toBe('ABCDEF');
  });
});

describe('isRoomCode', () => {
  it('takes 4 to 6 letters or numbers', () => {
    expect(isRoomCode('AB12')).toBe(true);
    expect(isRoomCode('AB12CD')).toBe(true);
    expect(isRoomCode('ABC')).toBe(false);
    expect(isRoomCode('AB12CDE')).toBe(false);
    expect(isRoomCode('AB-12')).toBe(false);
  });
});
