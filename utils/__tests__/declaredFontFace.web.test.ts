/**
 * @jest-environment jsdom
 */

import { loadDeclaredFontFace } from 'platework/src/utils/declaredFontFace.web';

function setFonts(fonts: unknown) {
  Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
}

describe('loadDeclaredFontFace (web)', () => {
  afterEach(() => {
    Reflect.deleteProperty(document, 'fonts');
  });

  it('answers null when the browser has no font set', () => {
    expect(loadDeclaredFontFace('Foo')).toBeNull();
  });

  it('answers null when no declared face has that family', () => {
    setFonts({
      [Symbol.iterator]: () => [{ family: '"Bar"' }][Symbol.iterator](),
      load: jest.fn(),
    });

    expect(loadDeclaredFontFace('Foo')).toBeNull();
  });

  it('loads a declared face whose family is quoted and resolves to nothing', async () => {
    const load = jest.fn(() => Promise.resolve([{}]));
    setFonts({ [Symbol.iterator]: () => [{ family: '"Foo"' }][Symbol.iterator](), load });

    const result = loadDeclaredFontFace('Foo');

    expect(load).toHaveBeenCalledWith('1em "Foo"');
    await expect(result).resolves.toBeUndefined();
  });
});
