import {
  MEMPHIS_ART,
  MEMPHIS_ART_HEIGHT,
  MEMPHIS_ART_WIDTH,
  MEMPHIS_GRAIN,
  MEMPHIS_TILE_SIZE,
  MEMPHIS_WRAPPED_COLUMNS,
} from 'platework/src/skin/memphisArt';

import { SITE_BACKGROUND_CLASS, siteBackgroundStroke } from '@/components/website/siteBackground';

const GRAIN_ID = 'memphis-pattern-grain';
const ART_ID = 'memphis-pattern-art';
const ART = MEMPHIS_ART[0];

export function SiteBackground() {
  return (
    <svg
      className={SITE_BACKGROUND_CLASS}
      aria-hidden="true"
      focusable="false"
      width="100%"
      height="100%"
    >
      <defs>
        <pattern
          id={GRAIN_ID}
          width={MEMPHIS_TILE_SIZE}
          height={MEMPHIS_TILE_SIZE}
          patternUnits="userSpaceOnUse"
        >
          <path
            d={MEMPHIS_GRAIN.ink}
            strokeWidth={0.65}
            strokeLinecap="round"
            style={siteBackgroundStroke('grainInk')}
          />
          <path
            d={MEMPHIS_GRAIN.tint}
            strokeWidth={0.85}
            strokeLinecap="round"
            style={siteBackgroundStroke('grainTint')}
          />
        </pattern>
        <pattern
          id={ART_ID}
          width={MEMPHIS_ART_WIDTH}
          height={MEMPHIS_ART_HEIGHT}
          patternUnits="userSpaceOnUse"
        >
          {MEMPHIS_WRAPPED_COLUMNS.map((x) => (
            <g key={x} transform={`translate(${x} 0)`} fill="none">
              <path
                d={ART.line}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={siteBackgroundStroke('line')}
              />
              <path
                d={ART.outline}
                strokeWidth={2}
                strokeLinejoin="round"
                style={siteBackgroundStroke('outline')}
              />
              <path d={ART.curve} strokeWidth={6} style={siteBackgroundStroke('curve')} />
              <path
                d={ART.dots}
                strokeWidth={2.4}
                strokeLinecap="round"
                style={siteBackgroundStroke('dots')}
              />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${GRAIN_ID})`} />
      <rect width="100%" height="100%" fill={`url(#${ART_ID})`} />
    </svg>
  );
}
