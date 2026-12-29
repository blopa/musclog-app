import { skinBoxVariables } from 'platework/src/theme/skinBox';
import { MEMPHIS_SKIN, MEMPHIS_SWATCHES, MEMPHIS_TONES } from 'platework/theme/skin';
import { darkCssVariables } from 'platework/theme/tokens';

import { skinIdOf, THEME_DEFINITIONS, THEME_IDS } from '@/theme.registry';

const SKIN = 'html[data-skin="memphis"]';
const SITE = `${SKIN}.hide-desktop-wrapper`;
const PLATED_SKIN_SELECTOR = 'html[data-skin="plated"]';
const PLATED_SITE = `${PLATED_SKIN_SELECTOR}.hide-desktop-wrapper`;
const LIGHT_SITES = (THEME_IDS as readonly (keyof typeof THEME_DEFINITIONS)[])
  .filter((id) => THEME_DEFINITIONS[id].mode === 'light' && skinIdOf(id) === 'memphis')
  .map((id) => `${SITE}[data-theme-id="${id}"]`);

const INK = 'rgb(var(--c-text-primary))';
const MUTED_INK = 'rgb(var(--c-text-secondary))';
const FACE = 'rgb(var(--c-bg-card))';
const RAISED = 'rgb(var(--c-bg-cardElevated))';
const TINT = 'rgb(var(--c-bg-tint))';
const ACCENT_SURFACE = 'rgb(var(--c-border-accent))';
const ACCENT = 'rgb(var(--c-accent-primary))';
const ON_ACCENT = 'rgb(var(--c-text-on-accent))';
const ERROR_INK = 'rgb(var(--c-status-error))';
const PLATED_PLATE = 'rgb(var(--c-accent-primary) / 0.35)';
const PLATE = 'var(--site-plate)';

const { outline, plateOffset } = MEMPHIS_SKIN;
const { black, lightGreen, pink, purple, red, yellow } = MEMPHIS_SWATCHES;

const DISPLAY_FAMILY = `'${MEMPHIS_SKIN.displayFont.family}',ui-sans-serif,system-ui,sans-serif`;
const DISPLAY = [
  `font-family:${DISPLAY_FAMILY}`,
  'font-style:italic',
  'font-weight:800',
  'font-synthesis:none',
  'letter-spacing:0',
];

const CUT_SURFACE = ['border-radius:4px 20px', 'corner-shape:bevel'];
const CUT_CONTROL = ['border-radius:3px 12px', 'corner-shape:bevel'];

const CYCLE = ['primary', 'cyan', 'yellow', 'pink'] as const;

const SELECTED = ['aria-pressed', 'aria-checked', 'aria-selected'].map(
  (attribute) => `.site-key:where([${attribute}="true"])`
);

const TONE_ALIASES: Partial<Record<keyof typeof MEMPHIS_TONES, string[]>> = {
  primary: [
    ...SELECTED,
    '.site-key:where([aria-current="page"])',
    '.site-option[aria-selected="true"]',
    '.site-option[aria-current="true"]',
    '.peer:checked~.site-option',
    'table thead th',
  ],
  cyan: ['.blog-prose blockquote'],
  yellow: ['.blog-prose :not(pre)>code'],
};

const FIELDS = [
  'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"])',
  'textarea',
  'select',
  '.site-field',
];

type SkinCssTokens = {
  skin: string;
  site: string;
  defaultPlate: string;
  selectionBg: string;
  selectionInk: string;
  focusOutline: string;
  headingShadow: string;
  sectionRule: string;
  barBg: string;
  barBorder: string;
  barPlate: string;
  cardBorder: string;
  listPlates: readonly string[];
  tileBg: string;
  tileInk?: string;
  tileBorder: string;
  tilePlate: string;
  mosaicBorder: string;
  accentControl: string;
  blockquoteBorder: string;
  preBorder: string;
  codeBorder: string;
  hrColor: string;
  markerColor: string;
  focusField: string;
  invalidBorder: string;
  linkHoverBg: string;
  linkHoverInk: string;
  pinkPlate: string;
  outlineOverride: string;
  landingBorder: string;
  landingPlate: string;
  lightFocusSites?: readonly string[];
  lightFocusColor?: string;
};

const MEMPHIS_TOKENS: SkinCssTokens = {
  skin: SKIN,
  site: SITE,
  defaultPlate: purple,
  selectionBg: lightGreen,
  selectionInk: black,
  focusOutline: yellow,
  headingShadow: purple,
  sectionRule: INK,
  barBg: lightGreen,
  barBorder: black,
  barPlate: purple,
  cardBorder: INK,
  listPlates: CYCLE.map((tone) => MEMPHIS_TONES[tone].fill),
  tileBg: lightGreen,
  tileBorder: black,
  tilePlate: purple,
  mosaicBorder: black,
  accentControl: lightGreen,
  blockquoteBorder: black,
  preBorder: INK,
  codeBorder: black,
  hrColor: pink,
  markerColor: pink,
  focusField: lightGreen,
  invalidBorder: red,
  linkHoverBg: lightGreen,
  linkHoverInk: black,
  pinkPlate: pink,
  outlineOverride: black,
  landingBorder: INK,
  landingPlate: purple,
  lightFocusSites: LIGHT_SITES,
  lightFocusColor: purple,
};

const PLATED_TOKENS: SkinCssTokens = {
  skin: PLATED_SKIN_SELECTOR,
  site: PLATED_SITE,
  defaultPlate: PLATED_PLATE,
  selectionBg: ACCENT,
  selectionInk: ON_ACCENT,
  focusOutline: ACCENT,
  headingShadow: PLATED_PLATE,
  sectionRule: MUTED_INK,
  barBg: ACCENT,
  barBorder: INK,
  barPlate: PLATED_PLATE,
  cardBorder: MUTED_INK,
  listPlates: [PLATED_PLATE, RAISED, ACCENT_SURFACE, 'rgb(var(--c-text-secondary) / 0.35)'],
  tileBg: ACCENT,
  tileInk: ON_ACCENT,
  tileBorder: INK,
  tilePlate: PLATED_PLATE,
  mosaicBorder: MUTED_INK,
  accentControl: ACCENT,
  blockquoteBorder: MUTED_INK,
  preBorder: MUTED_INK,
  codeBorder: MUTED_INK,
  hrColor: ACCENT,
  markerColor: ACCENT,
  focusField: ACCENT,
  invalidBorder: ERROR_INK,
  linkHoverBg: ACCENT,
  linkHoverInk: ON_ACCENT,
  pinkPlate: PLATED_PLATE,
  outlineOverride: INK,
  landingBorder: MUTED_INK,
  landingPlate: PLATED_PLATE,
};

function scoped(scope: string, selectors: string[], declarations: string[]): string {
  return `${selectors.map((selector) => `${scope} ${selector}`).join(',')}{${declarations.join(';')}}`;
}

function plate(size: number, color: string = PLATE): string {
  return `box-shadow:${size}px ${size}px 0 ${color} !important`;
}

function border(width: number, color: string): string[] {
  return ['border-style:solid', `border-width:${width}px`, `border-color:${color}`];
}

function memphisToneRules(): string[] {
  return Object.entries(MEMPHIS_TONES).map(([name, tone]) => {
    const position = CYCLE.indexOf(name as (typeof CYCLE)[number]) + 1;
    const cycled = position
      ? [
          `.site-mosaic>:nth-child(4n+${position})`,
          `.site-chips>.site-chip:nth-child(4n+${position})`,
        ]
      : [];
    const variables = skinBoxVariables(darkCssVariables, {
      ink: tone.ink,
      fill: tone.fill,
      web: true,
    });

    return scoped(
      SITE,
      [
        `.site-tone-${name}`,
        ...(TONE_ALIASES[name as keyof typeof MEMPHIS_TONES] ?? []),
        ...cycled,
      ],
      [
        `background-color:${tone.fill} !important`,
        `color:${tone.ink} !important`,
        `border-color:${tone.outline} !important`,
        `--site-plate:${tone.plate}`,
        ...Object.entries(variables).map(([variable, value]) => `${variable}:${String(value)}`),
      ]
    );
  });
}

function platedToneRules(): string[] {
  const neutralTones: {
    name: Exclude<keyof typeof MEMPHIS_TONES, 'primary'>;
    fill: string;
    plateColor: string;
  }[] = [
    { name: 'cyan', fill: ACCENT_SURFACE, plateColor: PLATED_PLATE },
    { name: 'pink', fill: RAISED, plateColor: TINT },
    { name: 'orange', fill: RAISED, plateColor: ACCENT_SURFACE },
    { name: 'yellow', fill: RAISED, plateColor: PLATED_PLATE },
    { name: 'lilac', fill: TINT, plateColor: ACCENT_SURFACE },
    { name: 'paper', fill: FACE, plateColor: RAISED },
  ];
  const mosaicCycle: { fill: string; plateColor: string }[] = [
    { fill: ACCENT_SURFACE, plateColor: PLATED_PLATE },
    { fill: RAISED, plateColor: ACCENT_SURFACE },
    { fill: FACE, plateColor: PLATED_PLATE },
    { fill: TINT, plateColor: RAISED },
  ];

  return [
    scoped(
      PLATED_SITE,
      ['.site-tone-primary', ...(TONE_ALIASES.primary ?? [])],
      [
        `background-color:${ACCENT} !important`,
        `color:${ON_ACCENT} !important`,
        `border-color:${INK} !important`,
        `--site-plate:${PLATED_PLATE}`,
      ]
    ),
    scoped(
      PLATED_SITE,
      [
        '.site-tone-primary :is(h1,h2,h3,h4,p,span,li,dt,dd,strong,em,small,label):not(.site-key):not(.site-key *):not(.site-tone-cyan):not(.site-tone-cyan *):not(.site-tone-pink):not(.site-tone-pink *):not(.site-tone-orange):not(.site-tone-orange *):not(.site-tone-yellow):not(.site-tone-yellow *):not(.site-tone-lilac):not(.site-tone-lilac *):not(.site-tone-paper):not(.site-tone-paper *)',
        '.site-tone-primary>svg',
      ],
      [`color:${ON_ACCENT} !important`, 'stroke:currentColor !important']
    ),
    ...neutralTones.map(({ name, fill, plateColor }) =>
      scoped(
        PLATED_SITE,
        [`.site-tone-${name}`, ...(TONE_ALIASES[name] ?? [])],
        [
          `background-color:${fill} !important`,
          `color:${INK} !important`,
          `border-color:${MUTED_INK} !important`,
          `--site-plate:${plateColor}`,
        ]
      )
    ),
    ...mosaicCycle.map(({ fill, plateColor }, index) =>
      scoped(
        PLATED_SITE,
        [
          `.site-mosaic>:nth-child(4n+${index + 1})`,
          `.site-chips>.site-chip:nth-child(4n+${index + 1})`,
        ],
        [
          `background-color:${fill} !important`,
          `color:${INK} !important`,
          `border-color:${MUTED_INK} !important`,
          `--site-plate:${plateColor}`,
        ]
      )
    ),
  ];
}

function surfaceRulesFor(tokens: SkinCssTokens): string[] {
  const site = (selectors: string[], declarations: string[]) =>
    scoped(tokens.site, selectors, declarations);

  return [
    `${tokens.site}{--site-plate:${tokens.defaultPlate}}`,
    site(['::selection'], [`background:${tokens.selectionBg}`, `color:${tokens.selectionInk}`]),
    site(
      [':focus-visible'],
      [`outline:${outline.strong}px solid ${tokens.focusOutline} !important`, 'outline-offset:2px']
    ),
    site(['h1', 'h2', '.site-display', '.blog-prose h2', '.blog-prose h3'], DISPLAY),
    site(['h1'], [`text-shadow:3px 3px 0 ${tokens.headingShadow}`]),
    site(['.border-t'], [`border-top-width:${outline.regular}px`]),
    site(['.border-b'], [`border-bottom-width:${outline.regular}px`]),
    site(
      ['.site-header'],
      [`border-bottom:${outline.strong}px solid ${tokens.sectionRule} !important`]
    ),
    site(
      ['.site-section', '.site-footer'],
      [`border-top:${outline.strong}px solid ${tokens.sectionRule} !important`]
    ),
    site(
      ['.site-bar::after'],
      [
        "content:''",
        'display:block',
        'width:4.5rem',
        'height:0.75rem',
        'margin-top:0.75rem',
        `background:${tokens.barBg}`,
        ...border(outline.regular, tokens.barBorder),
        plate(plateOffset.sm, tokens.barPlate),
      ]
    ),
    site(
      ['.site-card', '.site-list>*'],
      [
        ...border(outline.regular, `${tokens.cardBorder} !important`),
        `background-color:${FACE} !important`,
        plate(plateOffset.md),
        ...CUT_SURFACE,
      ]
    ),
    site(['.site-card.border-dashed'], ['border-style:dashed']),
    site(['.site-list'], ['display:grid', 'gap:1.25rem', 'border:0 !important']),
    site(['.site-list>*'], ['padding-left:1.25rem', 'padding-right:1.25rem']),
    ...tokens.listPlates.map((plateColor, index) =>
      site([`.site-list>:nth-child(4n+${index + 1})`], [`--site-plate:${plateColor}`])
    ),
    site(['.site-popover'], [plate(plateOffset.lg)]),
    site(
      ['.site-key'],
      [
        ...border(outline.regular, `${tokens.cardBorder} !important`),
        plate(plateOffset.sm),
        ...CUT_CONTROL,
        'transition:translate 100ms,box-shadow 100ms,background-color 150ms,color 150ms',
      ]
    ),
    site(
      ['.site-chip'],
      [...border(outline.regular, `${tokens.cardBorder} !important`), plate(2), 'border-radius:6px']
    ),
    site(['.site-chips>.site-chip:nth-child(odd)'], ['rotate:-1.5deg']),
    site(['.site-chips>.site-chip:nth-child(even)'], ['rotate:1.5deg']),
    site(
      ['.site-tile'],
      [
        `background-color:${tokens.tileBg} !important`,
        ...(tokens.tileInk ? [`color:${tokens.tileInk} !important`] : []),
        ...border(outline.regular, tokens.tileBorder),
        plate(plateOffset.sm, tokens.tilePlate),
        'rotate:-6deg',
      ]
    ),
    site(['table thead th:not([class*="py-"])'], ['padding-top:0.5rem']),
    site(
      ['table th:first-child:not([class*="px-"])', 'table td:first-child:not([class*="px-"])'],
      ['padding-left:0.5rem']
    ),
    site(['.site-option'], [...border(outline.regular, 'transparent'), 'border-radius:6px']),
    site(['.site-slab'], ['padding:2rem']),
    site(['.site-link'], ['padding:2px 6px', 'margin:-2px -6px', 'border-radius:4px']),
    site(['.site-sticker'], ['padding:1.25rem', 'rotate:-3deg']),
    site(['.site-mosaic'], ['gap:1.5rem']),
    site(
      ['.site-mosaic>*'],
      [
        ...border(outline.regular, tokens.mosaicBorder),
        'padding:1.25rem',
        plate(plateOffset.md),
        ...CUT_SURFACE,
      ]
    ),
    site(FIELDS, [
      ...border(outline.regular, `${tokens.cardBorder} !important`),
      `background-color:${FACE} !important`,
      ...CUT_CONTROL,
    ]),
    site(['input', 'textarea', 'select'], [`accent-color:${tokens.accentControl}`]),
    site(['.site-solid'], ['background-color:rgb(var(--c-bg-primary)) !important']),
    site(['.site-bare'], ['border:0 !important', 'background-color:transparent !important']),
  ];
}

function blogRulesFor(tokens: SkinCssTokens): string[] {
  const site = (selectors: string[], declarations: string[]) =>
    scoped(tokens.site, selectors, declarations);

  return [
    site(
      ['.blog-prose blockquote'],
      [
        ...border(outline.regular, tokens.blockquoteBorder),
        'padding:1rem 1.25rem',
        plate(plateOffset.md),
        ...CUT_SURFACE,
      ]
    ),
    site(
      ['.blog-prose pre'],
      [...border(outline.regular, tokens.preBorder), plate(plateOffset.md), ...CUT_SURFACE]
    ),
    site(
      ['.blog-prose :not(pre)>code'],
      [...border(outline.regular, tokens.codeBorder), 'border-radius:4px', 'font-weight:700']
    ),
    site(
      ['.blog-prose img'],
      [...border(outline.regular, tokens.preBorder), plate(plateOffset.md), ...CUT_SURFACE]
    ),
    site(['.blog-prose .blog-gallery-track'], ['padding-right:0.5rem', 'padding-bottom:1rem']),
    site(
      ['.blog-prose .blog-gallery-button', '.blog-share-button'],
      [...border(outline.regular, tokens.preBorder), plate(plateOffset.sm), 'border-radius:6px']
    ),
    site(['.blog-prose hr'], [`border-top:${outline.strong}px dashed ${tokens.hrColor}`]),
    site(['.blog-prose li::marker'], [`color:${tokens.markerColor}`]),
  ];
}

function stateRulesFor(tokens: SkinCssTokens): string[] {
  const site = (selectors: string[], declarations: string[]) =>
    scoped(tokens.site, selectors, declarations);
  const travel = plateOffset.sm * MEMPHIS_SKIN.pressTravel;
  const pressable = ':is(a,button,label,summary).site-key';

  return [
    site([`${pressable}:hover:not(:disabled)`], ['translate:-1px -1px', plate(plateOffset.sm + 1)]),
    site(
      [`${pressable}:active:not(:disabled)`],
      [`translate:${travel}px ${travel}px`, plate(plateOffset.sm - travel)]
    ),
    site(
      ['.site-key:disabled', 'span.site-key:not([aria-current])'],
      ['box-shadow:none !important']
    ),
    site(
      ['a.site-card:hover', '.site-card.group:hover', '.site-list>:hover'],
      ['translate:-2px -2px', plate(plateOffset.lg)]
    ),
    site(
      FIELDS.map((field) => `${field}:focus`),
      [
        `border-color:${tokens.focusField} !important`,
        `outline:1px solid ${tokens.focusField} !important`,
      ]
    ),
    site(
      FIELDS.map((field) => `${field}[aria-invalid="true"]`),
      [`border-color:${tokens.invalidBorder} !important`]
    ),
    ...(tokens.lightFocusSites && tokens.lightFocusColor
      ? tokens.lightFocusSites.map((scope) =>
          scoped(
            scope,
            [':focus-visible', ...FIELDS.map((field) => `${field}:focus`)],
            [
              `outline:${outline.strong}px solid ${tokens.lightFocusColor} !important`,
              'outline-offset:2px',
            ]
          )
        )
      : []),
    site(
      ['.site-link:hover'],
      [`background-color:${tokens.linkHoverBg}`, `color:${tokens.linkHoverInk} !important`]
    ),
    site(['.site-plate-pink'], [`--site-plate:${tokens.pinkPlate}`]),
    site(['.site-outline-black'], [`border-color:${tokens.outlineOverride} !important`]),
    `@media (prefers-reduced-motion: reduce){${site(['.site-key', '.site-card'], ['transition:none'])}}`,
  ];
}

function landingRulesFor(tokens: SkinCssTokens): string[] {
  const surface = [
    ...border(outline.regular, tokens.landingBorder),
    `background-color:${FACE}`,
    plate(plateOffset.sm, tokens.landingPlate),
    ...CUT_CONTROL,
  ];

  return [
    scoped(
      tokens.skin,
      ['.expo-web-landing-name'],
      [...DISPLAY, `text-shadow:3px 3px 0 ${tokens.landingPlate}`]
    ),
    scoped(tokens.skin, ['.expo-web-landing-feature'], [...surface, 'padding:0.6rem 0.75rem']),
    scoped(tokens.skin, ['.expo-web-landing-qrcode'], surface),
  ];
}

export function retroSkinCss(): string {
  return [
    ...surfaceRulesFor(MEMPHIS_TOKENS),
    ...blogRulesFor(MEMPHIS_TOKENS),
    ...memphisToneRules(),
    ...stateRulesFor(MEMPHIS_TOKENS),
    ...landingRulesFor(MEMPHIS_TOKENS),
    ...surfaceRulesFor(PLATED_TOKENS),
    ...blogRulesFor(PLATED_TOKENS),
    ...platedToneRules(),
    ...stateRulesFor(PLATED_TOKENS),
    ...landingRulesFor(PLATED_TOKENS),
  ].join('\n');
}
