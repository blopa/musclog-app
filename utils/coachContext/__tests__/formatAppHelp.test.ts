import { formatAppHelp } from '@/utils/coachContext/formatAppHelp';

const HEADING = 'How the Musclog app works (help text from the app):';

describe('formatAppHelp', () => {
  it('lists every snippet in the long form and only the first in the short form', () => {
    const result = formatAppHelp(
      [
        { id: 'a', text: 'The diary logs food.' },
        { id: 'b', text: 'Rest timers start after a set.' },
      ],
      1
    );

    expect(result.long).toBe(
      `${HEADING}\n- The diary logs food.\n- Rest timers start after a set.`
    );
    expect(result.short).toBe(`${HEADING}\n- The diary logs food.`);
  });

  it('trims snippet text and skips blank snippets', () => {
    const result = formatAppHelp(
      [
        { id: 'a', text: '  ' },
        { id: 'b', text: '  Weekly Review opens from Home. ' },
      ],
      1
    );

    expect(result.short).toBe(`${HEADING}\n- Weekly Review opens from Home.`);
    expect(result.long).toBe(`${HEADING}\n- Weekly Review opens from Home.`);
  });

  it('takes the number of short lines from the caller', () => {
    const result = formatAppHelp(
      [
        { id: 'a', text: 'One.' },
        { id: 'b', text: 'Two.' },
        { id: 'c', text: 'Three.' },
      ],
      2
    );

    expect(result.short).toBe(`${HEADING}\n- One.\n- Two.`);
    expect(result.long).toBe(`${HEADING}\n- One.\n- Two.\n- Three.`);
  });

  it('returns the heading alone for no snippets', () => {
    expect(formatAppHelp([], 1)).toEqual({ short: HEADING, long: HEADING });
  });
});
