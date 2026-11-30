export const LOGGY_PALETTE = {
  ink: '#1b314d',
  paper: '#fcf9f4',
  green: '#47ad92',
  teal: '#2f7e78',
  coral: '#ee8074',
  yellow: '#f5c84c',
  sky: '#8ad4ec',
  tan: '#efd9b4',
} as const;

export type PosterGround = {
  background: string;
  ink: string;
  highlight: string;
  mark: string;
  track: string;
};

export type PosterGroundName = 'yellow' | 'sky' | 'coral' | 'tan' | 'paper' | 'ink';

function withAlpha(hex: string, alpha: number): string {
  const channel = Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0');

  return `${hex}${channel}`;
}

function lightGround(background: string): PosterGround {
  return {
    background,
    ink: LOGGY_PALETTE.ink,
    highlight: LOGGY_PALETTE.ink,
    mark: withAlpha(LOGGY_PALETTE.ink, 0.38),
    track: withAlpha(LOGGY_PALETTE.ink, 0.12),
  };
}

export const POSTER_GROUNDS: Record<PosterGroundName, PosterGround> = {
  yellow: lightGround(LOGGY_PALETTE.yellow),
  sky: lightGround(LOGGY_PALETTE.sky),
  coral: lightGround(LOGGY_PALETTE.coral),
  tan: lightGround(LOGGY_PALETTE.tan),
  paper: lightGround(LOGGY_PALETTE.paper),
  ink: {
    background: LOGGY_PALETTE.ink,
    ink: LOGGY_PALETTE.paper,
    highlight: LOGGY_PALETTE.yellow,
    mark: withAlpha(LOGGY_PALETTE.paper, 0.45),
    track: withAlpha(LOGGY_PALETTE.paper, 0.16),
  },
};
