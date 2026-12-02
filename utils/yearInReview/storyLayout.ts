const DESIGN_HEIGHT = 600;
const MIN_SCALE = 0.72;
const MAX_SCALE = 1.2;

export const POSTER_FIGURE_GLYPH_RATIO = 0.72;

export function storyScale(posterHeight: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, posterHeight / DESIGN_HEIGHT));
}
