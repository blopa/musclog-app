import { fitFontSize } from 'platework/src/utils/fitText';

import { POSTER_FIGURE_GLYPH_RATIO, storyScale } from '@/utils/yearInReview/storyLayout';

describe('storyScale', () => {
  it('shrinks a poster on a small phone but keeps it readable', () => {
    expect(storyScale(300)).toBe(0.72);
    expect(storyScale(480)).toBe(0.8);
    expect(storyScale(600)).toBe(1);
  });

  it('stops growing on a tall screen', () => {
    expect(storyScale(2000)).toBe(1.2);
  });
});

describe('poster figures', () => {
  it('fit a four-digit year on one line at every poster scale', () => {
    const innerWidth = 317;

    for (const scale of [0.72, 1, 1.2]) {
      const fontSize = fitFontSize('2026', innerWidth, 132 * scale, POSTER_FIGURE_GLYPH_RATIO);

      expect(4 * POSTER_FIGURE_GLYPH_RATIO * fontSize).toBeLessThanOrEqual(innerWidth);
    }
  });

  it('shrink a year below the largest size when the poster is narrow', () => {
    expect(fitFontSize('2026', 317, 158, POSTER_FIGURE_GLYPH_RATIO)).toBeLessThan(158);
  });
});
