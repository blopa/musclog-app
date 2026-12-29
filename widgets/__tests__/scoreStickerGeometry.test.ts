import { stickerFileName, stickerGeometry, stickerText } from '../scoreStickerGeometry';

const sticker = (text: string, alone = false, tilt = -12) =>
  stickerGeometry({ text, tilt, alone, outlineWidth: 2, plateOffset: 4 });
const colors = { fill: '#111111', ink: '#222222', outline: '#333333', plate: '#444444' };

describe('score sticker geometry', () => {
  it.each([
    [-12, false],
    [-8, true],
    [15, false],
    [0, true],
  ])('fits the box tilted by %s degrees inside its canvas (alone: %s)', (tilt, alone) => {
    const { width, height, faceWidth, faceHeight, plateOffset } = sticker('87', alone, tilt);
    const radians = (tilt * Math.PI) / 180;
    const corners = [
      [0, 0],
      [faceWidth + plateOffset, 0],
      [0, faceHeight + plateOffset],
      [faceWidth + plateOffset, faceHeight + plateOffset],
    ].map(([x, y]) => [
      x * Math.cos(radians) - y * Math.sin(radians),
      x * Math.sin(radians) + y * Math.cos(radians),
    ]);
    const span = (axis: number) =>
      Math.max(...corners.map((corner) => corner[axis])) -
      Math.min(...corners.map((corner) => corner[axis]));

    expect(width).toBeGreaterThanOrEqual(span(0));
    expect(height).toBeGreaterThanOrEqual(span(1));
  });

  it('makes a three digit score wider than a two digit one', () => {
    expect(sticker('100').width).toBeGreaterThan(sticker('87').width);
  });

  it('draws a lone sticker bigger than a shared one', () => {
    const alone = sticker('87', true);
    const shared = sticker('87');

    expect(alone.width).toBeGreaterThan(shared.width);
    expect(alone.height).toBeGreaterThan(shared.height);
    expect(alone.fontSize).toBeGreaterThan(shared.fontSize);
  });

  it('writes a dash for a note', () => {
    expect(stickerText({ kind: 'note', score: '' })).toBe('–');
    expect(stickerText({ kind: 'score', score: '87' })).toBe('87');
  });
});

describe('score sticker file name', () => {
  const name = stickerFileName('87', sticker('87'), colors);

  it.each([
    ['score', stickerFileName('86', sticker('86'), colors)],
    ['size', stickerFileName('87', sticker('87', true), colors)],
    ['tilt', stickerFileName('87', sticker('87', false, -8), colors)],
    ...Object.keys(colors).map((key) => [
      `${key} colour`,
      stickerFileName('87', sticker('87'), { ...colors, [key]: '#abcdef' }),
    ]),
  ])('changes with the %s', (_what, changed) => {
    expect(changed).not.toBe(name);
  });

  it('holds only characters every file system takes', () => {
    const odd = stickerFileName('–', sticker('–'), {
      ...colors,
      fill: 'rgba(1, 2, 3, 0.5)',
      ink: '#222222ff',
    });

    for (const fileName of [name, odd]) {
      expect(fileName).toMatch(/^[A-Za-z0-9_.-]+$/);
    }
  });
});
