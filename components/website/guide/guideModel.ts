import type { TFunction } from 'i18next';

import { SETTINGS } from '@/constants/settingDefinitions';
import { foldSpoken } from '@/utils/textTokens';

import { FIND_YOUR_WAY, GUIDE_TASK_GROUPS } from './findYourWay';
import {
  type GuideChoices,
  type GuideEntry,
  type GuideScreen,
  SETTINGS_GUIDE_PAGES,
  type SettingsGuidePage,
} from './settingsGuide';

export const GUIDE_PATH = '/guide';

export type GuidePageLink = { slug: string; titleKey: string };

export const GUIDE_PAGES: readonly GuidePageLink[] = [FIND_YOUR_WAY, ...SETTINGS_GUIDE_PAGES];

export const GUIDE_SLUGS: readonly string[] = GUIDE_PAGES.map(({ slug }) => slug);

export type ResolvedChoice = { id: string; title: string; description?: string };

export type GuideSearchItem = {
  key: string;
  title: string;
  path: readonly string[];
  text: string;
  href: string;
};

export function guidePath(slug: string, anchor?: string): string {
  return `${GUIDE_PATH}/${slug}${anchor ? `#${anchor}` : ''}`;
}

export function settingsGuidePage(slug: string): SettingsGuidePage | null {
  return SETTINGS_GUIDE_PAGES.find((page) => page.slug === slug) ?? null;
}

export function visibleScreens(screens: readonly GuideScreen[]): GuideScreen[] {
  return screens.filter((screen) => screen.isAvailable?.() ?? true);
}

export function pageScreens(page: SettingsGuidePage): GuideScreen[] {
  return page.groups.flatMap((group) => visibleScreens(group.screens));
}

export function defaultState(entry: GuideEntry): 'off' | 'on' | null {
  const definition = Object.entries(SETTINGS).find(([name]) => name === entry.setting)?.[1];
  const value = entry.byDefault === undefined ? definition?.defaultValue : entry.byDefault;

  if (typeof value !== 'boolean') {
    return null;
  }

  return value ? 'on' : 'off';
}

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined;

function choicesFromCopy(
  t: TFunction,
  { from, hintsFrom }: Extract<GuideChoices, { from: string }>
): ResolvedChoice[] {
  const copy = t(from, { returnObjects: true }) as Record<string, unknown>;
  const hints = hintsFrom
    ? (t(hintsFrom, { returnObjects: true }) as Record<string, unknown>)
    : ({} as Record<string, unknown>);

  return Object.entries(copy).flatMap(([id, value]) => {
    const fields =
      typeof value === 'string' ? { label: value } : (value as Record<string, unknown>);
    const title = text(fields.label) ?? text(fields.name);

    return title
      ? [
          {
            id,
            title,
            description: text(fields.description) ?? text(fields.hint) ?? text(hints[id]),
          },
        ]
      : [];
  });
}

export function resolveChoices(t: TFunction, choices: GuideChoices | undefined): ResolvedChoice[] {
  if (!choices) {
    return [];
  }

  if ('from' in choices) {
    return choicesFromCopy(t, choices);
  }

  return choices.map(({ titleKey, descriptionKey }) => ({
    id: titleKey,
    title: t(titleKey),
    description: descriptionKey ? t(descriptionKey) : undefined,
  }));
}

export function entryText(t: TFunction, entry: GuideEntry): string {
  return [
    ...[entry.descriptionKey, entry.hintKey].flatMap((key) => (key ? [t(key)] : [])),
    ...resolveChoices(t, entry.choices).flatMap(({ title, description }) =>
      description ? [title, description] : [title]
    ),
  ].join(' ');
}

export function buildGuideSearch(t: TFunction): GuideSearchItem[] {
  const settings = t('settings.title');
  const tasks = GUIDE_TASK_GROUPS.flatMap((group) =>
    group.tasks.map((task) => ({
      key: task.id,
      title: t(task.titleKey),
      path: task.path.map((step) => t(step)),
      text: t(task.descriptionKey),
      href: guidePath(FIND_YOUR_WAY.slug, task.id),
    }))
  );
  const screens = SETTINGS_GUIDE_PAGES.flatMap((page) =>
    pageScreens(page).flatMap((screen) => {
      const title = t(screen.titleKey);

      return [
        {
          key: screen.id,
          title,
          path: [settings],
          text: t(screen.introKey),
          href: guidePath(page.slug, screen.id),
        },
        ...screen.blocks.flatMap((block) =>
          block.entries.map((entry) => ({
            key: entry.id,
            title: t(entry.titleKey),
            path: [settings, title],
            text: entryText(t, entry),
            href: guidePath(page.slug, entry.id),
          }))
        ),
      ];
    })
  );

  return [...screens, ...tasks];
}

const fold = (value: string): string =>
  foldSpoken(value).replace(/ı/g, 'i').replace(/ł/g, 'l').replace(/ß/g, 'ss');

export function searchGuide(items: readonly GuideSearchItem[], query: string): GuideSearchItem[] {
  const words = fold(query).split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return [];
  }

  const ranked = items.flatMap((item) => {
    const title = fold(item.title);
    const everything = fold([item.title, ...item.path, item.text].join(' '));

    if (!words.every((word) => everything.includes(word))) {
      return [];
    }

    return [{ item, rank: words.every((word) => title.includes(word)) ? 0 : 1 }];
  });

  return ranked.sort((a, b) => a.rank - b.rank).map(({ item }) => item);
}
