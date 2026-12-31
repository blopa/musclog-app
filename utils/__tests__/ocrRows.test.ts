import { ocrRowsText } from '@/utils/ocrRows';

type Frame = { x: number; y: number; width: number; height: number };

const line = (text: string, x: number, y: number) => ({
  text,
  frame: { x, y, width: 50, height: 20 } satisfies Frame,
});

const TILT = 0.1;

const tiltedLine = (text: string, x: number, top: number, width = 50, height = 20) => ({
  text,
  frame: { x, y: top, width, height },
  elements: [
    { text, frame: { x, y: top, width: 20, height } },
    {
      text,
      frame: { x: x + width - 20, y: top + TILT * (width - 20), width: 20, height },
    },
  ],
});

describe('ocrRowsText', () => {
  it('joins names and values from separate blocks that share row heights', () => {
    const result = ocrRowsText({
      blocks: [
        { text: 'Fat\nProtein', lines: [line('Fat', 0, 0), line('Protein', 0, 30)] },
        { text: '2 g\n5 g', lines: [line('2 g', 200, 2), line('5 g', 200, 32)] },
      ],
    });

    expect(result).toBe('Fat 2 g\nProtein 5 g');
  });

  it('orders value columns left to right when the blocks arrive in the other order', () => {
    const result = ocrRowsText({
      blocks: [
        { text: '1 g\n4 g', lines: [line('1 g', 400, 0), line('4 g', 400, 30)] },
        {
          text: 'Fat',
          lines: [
            line('Fat', 0, 0),
            line('Protein', 0, 30),
            line('2 g', 200, 0),
            line('5 g', 200, 30),
          ],
        },
      ],
    });

    expect(result).toBe('Fat 2 g 1 g\nProtein 5 g 4 g');
  });

  it('keeps rows aligned on a tilted photo', () => {
    const result = ocrRowsText({
      blocks: [
        {
          text: 'Fat Protein',
          lines: [
            tiltedLine('Fat', 0, 0),
            tiltedLine('Protein', 0, 24),
            tiltedLine('2 g', 200, 20),
            tiltedLine('5 g', 200, 44),
          ],
        },
      ],
    });

    expect(result).toBe('Fat 2 g\nProtein 5 g');
  });

  it('stays straight when only the short amounts look slanted by a letter with a tail', () => {
    const words = (parts: [string, number, number, number, number][]) => {
      const elements = parts.map(([text, x, y, width, height]) => ({
        text,
        frame: { x, y, width, height },
      }));
      const [first, last] = [elements[0].frame, elements[elements.length - 1].frame];

      return {
        text: parts.map(([text]) => text).join(' '),
        frame: { x: first.x, y: first.y, width: last.x + last.width - first.x, height: 34 },
        elements,
      };
    };
    const lines = [
      words([
        ['of', 50, 40, 40, 34],
        ['saturates', 200, 40, 160, 34],
      ]),
      words([
        ['Fat', 50, 270, 50, 30],
        ['total', 120, 270, 90, 30],
      ]),
      words([
        ['6,4', 946, 270, 55, 32],
        ['g', 1008, 278, 18, 30],
      ]),
      words([['Protein', 50, 344, 130, 30]]),
      words([
        ['1,2', 946, 344, 55, 32],
        ['g', 1008, 352, 18, 30],
      ]),
      words([
        ['12', 946, 418, 40, 32],
        ['g', 1008, 426, 18, 30],
      ]),
    ];

    expect(ocrRowsText({ blocks: [{ text: '', lines }] })).toBe(
      'of saturates\nFat total 6,4 g\nProtein 1,2 g\n12 g'
    );
  });

  it('does not let long curved text under the table outvote its straight rows', () => {
    const across = (text: string, top: number, width: number, slope: number) => ({
      text,
      frame: { x: 0, y: top, width, height: 20 },
      elements: [
        { text, frame: { x: 0, y: top, width: 20, height: 20 } },
        { text, frame: { x: width - 20, y: top + slope * (width - 20), width: 20, height: 20 } },
      ],
    });
    const names = ['Fat', 'Saturates', 'Carbs', 'Sugars', 'Protein', 'Salt'];
    const lines = [
      ...names.map((name, index) => across(name, 30 * index, 220, 0)),
      ...names.map((name, index) => line(`${index} g`, 600, 30 * index)),
      across('Best before the date on the lid', 600, 1200, 0.06),
      across('Keep in a cool and dry place', 640, 1200, 0.06),
    ];

    expect(ocrRowsText({ blocks: [{ text: '', lines }] })).toContain('Fat 0 g\nSaturates 1 g');
  });

  it('reads blocks that have no lines and are themselves the line', () => {
    const result = ocrRowsText({
      blocks: [
        { text: 'Fat', frame: { x: 0, y: 0, width: 50, height: 20 } },
        { text: '2 g', frame: { x: 200, y: 0, width: 50, height: 20 } },
        { text: 'Protein', frame: { x: 0, y: 30, width: 50, height: 20 } },
        { text: '5 g', frame: { x: 200, y: 30, width: 50, height: 20 } },
      ],
    });

    expect(result).toBe('Fat 2 g\nProtein 5 g');
  });

  it('returns an empty string when there are no blocks', () => {
    expect(ocrRowsText({ blocks: undefined })).toBe('');
    expect(ocrRowsText({ blocks: [] })).toBe('');
  });

  it('skips lines without a frame and lines with only whitespace', () => {
    const result = ocrRowsText({
      blocks: [
        {
          text: 'Fat 2 g',
          lines: [{ text: 'Ghost' }, line('   ', 0, 0), line('Fat', 0, 0), line('2 g', 200, 0)],
        },
      ],
    });

    expect(result).toBe('Fat 2 g');
  });
});
