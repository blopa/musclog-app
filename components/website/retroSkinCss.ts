import { skinIdOf, THEME_DEFINITIONS, THEME_IDS } from '@/theme.registry';
import { MEMPHIS_SKIN, MEMPHIS_SWATCHES, MEMPHIS_TONES } from '@/theme.skin';
import { darkCssVariables } from '@/theme.tokens';
import { skinBoxVariables } from '@/utils/skinBox';

const SKIN = 'html[data-skin="memphis"]';
const SITE = `${SKIN}.hide-desktop-wrapper`;
const LIGHT_SITES = (THEME_IDS as readonly (keyof typeof THEME_DEFINITIONS)[])
  .filter((id) => THEME_DEFINITIONS[id].mode === 'light' && skinIdOf(id) === 'memphis')
  .map((id) => `${SITE}[data-theme-id="${id}"]`);

const INK = 'rgb(var(--c-text-primary))';
const FACE = 'rgb(var(--c-bg-card))';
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

function scoped(scope: string, selectors: string[], declarations: string[]): string {
  return `${selectors.map((selector) => `${scope} ${selector}`).join(',')}{${declarations.join(';')}}`;
}

function site(selectors: string[], declarations: string[]): string {
  return scoped(SITE, selectors, declarations);
}

function plate(size: number, color: string = PLATE): string {
  return `box-shadow:${size}px ${size}px 0 ${color} !important`;
}

function border(width: number, color: string): string[] {
  return ['border-style:solid', `border-width:${width}px`, `border-color:${color}`];
}

function toneRules(): string[] {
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

    return site(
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

function surfaceRules(): string[] {
  return [
    `${SITE}{--site-plate:${purple}}`,
    site(['::selection'], [`background:${lightGreen}`, `color:${black}`]),
    site(
      [':focus-visible'],
      [`outline:${outline.strong}px solid ${yellow} !important`, 'outline-offset:2px']
    ),
    site(['h1', 'h2', '.site-display', '.blog-prose h2', '.blog-prose h3'], DISPLAY),
    site(['h1'], [`text-shadow:3px 3px 0 ${purple}`]),
    site(['.border-t'], [`border-top-width:${outline.regular}px`]),
    site(['.border-b'], [`border-bottom-width:${outline.regular}px`]),
    site(['.site-header'], [`border-bottom:${outline.strong}px solid ${INK} !important`]),
    site(
      ['.site-section', '.site-footer'],
      [`border-top:${outline.strong}px solid ${INK} !important`]
    ),
    site(
      ['.site-bar::after'],
      [
        "content:''",
        'display:block',
        'width:4.5rem',
        'height:0.75rem',
        'margin-top:0.75rem',
        `background:${lightGreen}`,
        ...border(outline.regular, black),
        plate(plateOffset.sm, purple),
      ]
    ),
    site(
      ['.site-card', '.site-list>*'],
      [
        ...border(outline.regular, `${INK} !important`),
        `background-color:${FACE} !important`,
        plate(plateOffset.md),
        ...CUT_SURFACE,
      ]
    ),
    site(['.site-card.border-dashed'], ['border-style:dashed']),
    site(['.site-list'], ['display:grid', 'gap:1.25rem', 'border:0 !important']),
    site(['.site-list>*'], ['padding-left:1.25rem', 'padding-right:1.25rem']),
    ...CYCLE.map((tone, index) =>
      site([`.site-list>:nth-child(4n+${index + 1})`], [`--site-plate:${MEMPHIS_TONES[tone].fill}`])
    ),
    site(['.site-popover'], [plate(plateOffset.lg)]),
    site(
      ['.site-key'],
      [
        ...border(outline.regular, `${INK} !important`),
        plate(plateOffset.sm),
        ...CUT_CONTROL,
        'transition:translate 100ms,box-shadow 100ms,background-color 150ms,color 150ms',
      ]
    ),
    site(
      ['.site-chip'],
      [...border(outline.regular, `${INK} !important`), plate(2), 'border-radius:6px']
    ),
    site(['.site-chips>.site-chip:nth-child(odd)'], ['rotate:-1.5deg']),
    site(['.site-chips>.site-chip:nth-child(even)'], ['rotate:1.5deg']),
    site(
      ['.site-tile'],
      [
        `background-color:${lightGreen} !important`,
        ...border(outline.regular, black),
        plate(plateOffset.sm, purple),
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
      [...border(outline.regular, black), 'padding:1.25rem', plate(plateOffset.md), ...CUT_SURFACE]
    ),
    site(FIELDS, [
      ...border(outline.regular, `${INK} !important`),
      `background-color:${FACE} !important`,
      ...CUT_CONTROL,
    ]),
    site(['input', 'textarea', 'select'], [`accent-color:${lightGreen}`]),
    site(['.site-solid'], ['background-color:rgb(var(--c-bg-primary)) !important']),
    site(['.site-bare'], ['border:0 !important', 'background-color:transparent !important']),
  ];
}

function blogRules(): string[] {
  return [
    site(
      ['.blog-prose blockquote'],
      [
        ...border(outline.regular, black),
        'padding:1rem 1.25rem',
        plate(plateOffset.md),
        ...CUT_SURFACE,
      ]
    ),
    site(
      ['.blog-prose pre'],
      [...border(outline.regular, INK), plate(plateOffset.md), ...CUT_SURFACE]
    ),
    site(
      ['.blog-prose :not(pre)>code'],
      [...border(outline.regular, black), 'border-radius:4px', 'font-weight:700']
    ),
    site(
      ['.blog-prose img'],
      [...border(outline.regular, INK), plate(plateOffset.md), ...CUT_SURFACE]
    ),
    site(['.blog-prose .blog-gallery-track'], ['padding-right:0.5rem', 'padding-bottom:1rem']),
    site(
      ['.blog-prose .blog-gallery-button', '.blog-share-button'],
      [...border(outline.regular, INK), plate(plateOffset.sm), 'border-radius:6px']
    ),
    site(['.blog-prose hr'], [`border-top:${outline.strong}px dashed ${pink}`]),
    site(['.blog-prose li::marker'], [`color:${pink}`]),
  ];
}

function stateRules(): string[] {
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
      [`border-color:${lightGreen} !important`, `outline:1px solid ${lightGreen} !important`]
    ),
    site(
      FIELDS.map((field) => `${field}[aria-invalid="true"]`),
      [`border-color:${red} !important`]
    ),
    ...LIGHT_SITES.map((scope) =>
      scoped(
        scope,
        [':focus-visible', ...FIELDS.map((field) => `${field}:focus`)],
        [`outline:${outline.strong}px solid ${purple} !important`, 'outline-offset:2px']
      )
    ),
    site(['.site-link:hover'], [`background-color:${lightGreen}`, `color:${black} !important`]),
    site(['.site-plate-pink'], [`--site-plate:${pink}`]),
    site(['.site-outline-black'], [`border-color:${black} !important`]),
    `@media (prefers-reduced-motion: reduce){${site(['.site-key', '.site-card'], ['transition:none'])}}`,
  ];
}

function landingRules(): string[] {
  const surface = [
    ...border(outline.regular, INK),
    `background-color:${FACE}`,
    plate(plateOffset.sm, purple),
    ...CUT_CONTROL,
  ];

  return [
    scoped(SKIN, ['.expo-web-landing-name'], [...DISPLAY, `text-shadow:3px 3px 0 ${purple}`]),
    scoped(SKIN, ['.expo-web-landing-feature'], [...surface, 'padding:0.6rem 0.75rem']),
    scoped(SKIN, ['.expo-web-landing-qrcode'], surface),
  ];
}

export function retroSkinCss(): string {
  return [
    ...surfaceRules(),
    ...blogRules(),
    ...toneRules(),
    ...stateRules(),
    ...landingRules(),
  ].join('\n');
}
