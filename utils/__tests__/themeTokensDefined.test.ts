const { themeColorsById } = require('platework/theme/tokens');

function undefinedLeaves(node: unknown, path: string): string[] {
  if (node === undefined) {
    return [path];
  }

  if (node === null || typeof node !== 'object') {
    return [];
  }

  return Object.entries(node).flatMap(([key, value]) => undefinedLeaves(value, `${path}.${key}`));
}

describe('theme tokens', () => {
  it('gives every token of every theme a value', () => {
    expect(
      Object.entries(themeColorsById).flatMap(([id, colors]) => undefinedLeaves(colors, id))
    ).toEqual([]);
  });
});
