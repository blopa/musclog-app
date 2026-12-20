import { utf8ByteLength } from '@/utils/textBytes';

describe('utf8ByteLength', () => {
  it('counts 1 to 4 UTF-8 bytes per character', () => {
    expect(utf8ByteLength('')).toBe(0);
    expect(utf8ByteLength('abc')).toBe(3);
    expect(utf8ByteLength('é')).toBe(2);
    expect(utf8ByteLength('€')).toBe(3);
    expect(utf8ByteLength('😀')).toBe(4);
  });
});
