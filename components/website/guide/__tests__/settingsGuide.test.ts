import fs from 'node:fs';
import path from 'node:path';

import {
  readSource,
  SCREENS,
  type SettingsScreenKey,
  settingsWrittenBy,
} from '@/components/__tests__/settingsScreens';
import { hreflangAlternatePaths, WEBSITE_LOCALES } from '@/components/website/localeRoutes';
import websiteRoutes from '@/components/website/websiteRoutes.json';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SETTINGS_SCREENS } from '@/constants/settingsMenu';

import { FIND_YOUR_WAY, GUIDE_PICTURES, GUIDE_TASK_GROUPS, POPULAR_TASKS } from '../findYourWay';
import {
  buildGuideSearch,
  defaultState,
  GUIDE_PAGES,
  GUIDE_PATH,
  guidePath,
  resolveChoices,
  searchGuide,
} from '../guideModel';
import type { GuideEntry, GuideScreen } from '../guideTypes';
import { SETTINGS_GUIDE_PAGES } from '../settingsGuide';

const ROOT = path.resolve(__dirname, '../../../..');
const HOW_TO_FIX =
  'Describe it in components/website/guide/pages/ (docs/DESIGN.md, Where a setting goes)';

const GUIDE_SCREENS = SETTINGS_GUIDE_PAGES.flatMap((page) =>
  page.groups.flatMap((group) => group.screens)
);

const EXPLAINED_WITH: Record<string, string> = {
  readHealthBodyMetrics: 'readHealthData',
  readHealthNutrition: 'readHealthData',
  writeHealthBodyMetrics: 'writeHealthData',
  writeHealthNutrition: 'writeHealthData',
  writeHealthWorkouts: 'writeHealthData',
};

const OTHER_SCREENS: Record<string, readonly string[]> = {
  notifications: ['components/modals/NotificationsSettingsModal.tsx'],
  devices: ['app/app/devices/index.tsx'],
  'cycle-settings': [
    'components/modals/CycleSettingsModal.tsx',
    'components/cycle/CycleHealthSettings.tsx',
    'components/cycle/CycleReminderSettings.tsx',
    'components/cycle/CycleSharingSettings.tsx',
    'components/cycle/CycleTrackingModeSettings.tsx',
  ],
  'ai-providers': [
    'components/modals/AISettingsModal.tsx',
    'components/settings/AiProviderOrderSection.tsx',
    'components/settings/LocalLlmSettingsSection.tsx',
    'components/settings/OnDeviceAiSection.tsx',
    'components/settings/OwnKeyProviderSection.tsx',
    'components/settings/PremiumCard.tsx',
    'components/settings/SmartRoutingSection.tsx',
  ],
  'food-and-nutrition': [
    'components/settings/FoodQuickActionsPicker.tsx',
    'components/settings/FoodSearchSourcesSection.tsx',
  ],
  'health-sync': ['components/settings/HealthSyncPanel.tsx'],
  'help-and-feedback': ['components/cards/HelpAndFeedbackCard.tsx'],
  'whats-new': ['components/cards/WhatsNewCard.tsx'],
  legal: ['components/cards/LegalLinksCard.tsx'],
};

const PARTS_OF_A_ROW = new Set([
  'common.cancel',
  'common.confirm',
  'cycle.complete.backupDays',
  'cycle.complete.healthImport',
  'cycle.complete.healthRead',
  'cycle.complete.healthWrite',
  'cycle.complete.lastDays',
  'cycle.complete.shareSelected',
  'cycle.noData.resume',
  'cycle.noData.start',
  'cycle.portability.fullBackup',
  'cycle.reminders.leadDays',
  'cycle.reminders.pause.resume',
  'cycle.reminders.pill.packStart',
  'cycle.reminders.pill.time',
  'cycle.reminders.test',
  'cycle.reminders.time',
  'cycle.settings.delete.backupsTitle',
  'cycle.settings.delete.title',
  'cycle.settings.exportDays',
  'cycle.settings.exportPeriods',
  'cycle.settings.fertility.explainTitle',
  'cycle.settings.sectionPrivacy',
  'devices.empty.title',
  'devices.unsupported',
  'devices.yourDevices',
  'settings.advancedSettings.clearAppDataConfirmTitle',
  'settings.advancedSettings.confirmExport',
  'settings.advancedSettings.disableEncryptionConfirmTitle',
  'settings.advancedSettings.disableEncryptionInputLabel',
  'settings.advancedSettings.disableMinimumCaloriesConfirmTitle',
  'settings.advancedSettings.enableAdvancedDataManagementConfirmTitle',
  'settings.advancedSettings.enterEncryptionPhraseRequired',
  'settings.advancedSettings.includeDeletedRecords',
  'settings.aiSettings.localLlmBaseUrl',
  'settings.aiSettings.localLlmHelp',
  'settings.aiSettings.localLlmModel',
  'settings.aiSettings.musclogFreeTier.toggle',
  'settings.aiSettings.order.reset',
  'settings.basicSettings.healthSync.installHealthConnect',
  'settings.basicSettings.syncing',
  'settings.notificationsSettings.leadOnTime',
  'settings.notificationsSettings.quietFrom',
  'settings.notificationsSettings.quietUntil',
  'settings.notificationsSettings.updateIntervalOption',
  'settings.visualSettings.centerButton.popupTitle',
  'timePicker.selectTime',
  'voiceInput.downloadLanguage',
  'voiceInput.tools.sheetTitle',
  'voiceInput.tools.useRecommended',
  'workoutSettings.gyms.makeActive',
  'workoutSettings.gyms.noGym',
  'workoutSettings.restTimer.headsUpOff',
  'workoutSettings.restrictions.clear',
  'workoutSettings.title',
]);

const DRAWN_TITLE = /\b(?:label|title|name)(?:=\{|:)\s*(?:[^'}]{0,60}\?\s*)?t\(\s*'([^']+)'/g;

const OPTION_LISTS: Record<string, string> = {
  'what-you-track': 'settings.trackingFocus.options',
  'center-button': 'settings.visualSettings.centerButton.options',
  'bar-shortcuts': 'settings.visualSettings.navItems',
  'home-summary-card': 'settings.homeSummaryCard.options',
  'home-heatmaps': 'settings.homeHeatmaps.options',
  'heatmap-layout': 'settings.homeHeatmaps.layout.options',
  'home-balance-scores': 'settings.homeBalanceScores.options',
  'lock-screen-details': 'settings.notificationsSettings.lockScreenOptions',
  'reminder-style': 'settings.notificationsSettings.accountability',
  'pause-reminders': 'settings.notificationsSettings.pauseOptions',
  'app-lock': 'lock.areas',
  'exercises-to-avoid': 'workoutSettings.restrictions.kind',
  'group-food-by': 'settings.foodDiary.grouping.options',
  'cycle-goals': 'cycle.personalize.goals',
  'cycle-daily-fields': 'cycle.personalize.fields',
  'thinking-level': 'settings.aiSettings.thinkingLevel.levels',
  'photo-quality': 'settings.aiSettings.photoQuality.tier',
  'speech-models': 'speechRecognition.models.option',
};

const entriesOf = (screen: GuideScreen): GuideEntry[] =>
  screen.blocks.flatMap((block) => block.entries);

function keysIn(value: unknown): string[] {
  if (typeof value === 'string') {
    return /^[a-zA-Z]+(\.\w+)+$/.test(value) ? [value] : [];
  }

  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(keysIn) : [];
}

function guideScreen(id: string): GuideScreen {
  const screen = GUIDE_SCREENS.find((candidate) => candidate.id === id);

  if (!screen) {
    throw new Error(`The guide has no screen "${id}"`);
  }

  return screen;
}

const LOCALE_FOLDERS = WEBSITE_LOCALES.map(({ language }) => language.toLowerCase());

function copyOf(folder: string): Record<string, unknown> {
  const directory = path.join(ROOT, 'lang/locales', folder);

  return Object.assign(
    {},
    ...fs
      .readdirSync(directory)
      .filter((file) => file.endsWith('.json'))
      .map((file) => JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')))
  );
}

function translator(copy: Record<string, unknown>) {
  return ((key: string) =>
    key
      .split('.')
      .reduce<unknown>(
        (value, part) => (value as Record<string, unknown> | undefined)?.[part],
        copy
      ) ?? key) as unknown as Parameters<typeof buildGuideSearch>[0];
}

describe('the website guide keeps up with the settings', () => {
  it.each(Object.keys(SCREENS) as SettingsScreenKey[])(
    'explains every setting of the %s screen',
    (screen) => {
      const explained = new Set<string>(
        entriesOf(guideScreen(screen)).flatMap(({ setting }) => (setting ? [setting] : []))
      );
      const missing = settingsWrittenBy(SCREENS[screen]).filter(
        (setting) => !explained.has(EXPLAINED_WITH[setting] ?? setting)
      );

      expect({ missing, fix: HOW_TO_FIX }).toEqual({ missing: [], fix: HOW_TO_FIX });
    }
  );

  it('explains every row the settings screens draw', () => {
    const files = [...Object.values(SCREENS).flat(), ...Object.values(OTHER_SCREENS).flat()];
    const drawn = new Set(
      files.flatMap((file) => [...readSource(file).matchAll(DRAWN_TITLE)].map(([, key]) => key))
    );
    const explained = new Set(GUIDE_SCREENS.flatMap(keysIn));
    const missing = [...drawn].filter((key) => !explained.has(key) && !PARTS_OF_A_ROW.has(key));

    expect({ missing, fix: HOW_TO_FIX }).toEqual({ missing: [], fix: HOW_TO_FIX });
    expect([...PARTS_OF_A_ROW].filter((key) => !drawn.has(key) || explained.has(key))).toEqual([]);
  });

  it('shows every screen of the Settings menu', () => {
    const shown = GUIDE_SCREENS.map(({ id }) => id);

    expect(SETTINGS_SCREENS.map(({ id }) => id).filter((id) => !shown.includes(id))).toEqual([]);
  });

  it('lists every option the app offers where it names them', () => {
    const t = translator(copyOf('en-us')) as unknown as (key: string) => object;
    const entries = GUIDE_SCREENS.flatMap(entriesOf);

    for (const [id, from] of Object.entries(OPTION_LISTS)) {
      const listed = entries
        .find((entry) => entry.id === id)
        ?.choices?.map(({ titleKey }) => titleKey.slice(from.length + 1).split('.')[0]);

      expect({ id, listed }).toEqual({ id, listed: Object.keys(t(from)) });
    }
  });

  it('names real settings and states a default only where the definition cannot', () => {
    const entries = GUIDE_SCREENS.flatMap(entriesOf);

    const known = new Set<string>([
      ...Object.keys(SETTINGS),
      ...settingsWrittenBy([
        ...Object.values(SCREENS).flat(),
        ...Object.values(OTHER_SCREENS).flat(),
      ]),
    ]);

    expect(
      entries.flatMap(({ setting }) => (setting && !known.has(setting) ? [setting] : []))
    ).toEqual([]);
    expect(
      entries
        .filter(({ byDefault }) => typeof byDefault === 'boolean')
        .filter((entry) => defaultState({ ...entry, byDefault: undefined }) !== null)
        .filter((entry) => defaultState({ ...entry, byDefault: undefined }) === defaultState(entry))
        .map(({ id }) => id)
    ).toEqual([]);
  });
});

describe('the guide copy', () => {
  const used = [
    ...new Set([
      ...keysIn(SETTINGS_GUIDE_PAGES.map(({ routeKey: _, ...page }) => page)),
      ...keysIn(GUIDE_TASK_GROUPS),
      ...keysIn(GUIDE_PICTURES),
      FIND_YOUR_WAY.titleKey,
      FIND_YOUR_WAY.introKey,
    ]),
  ];

  it.each(LOCALE_FOLDERS)('resolves every key in %s, with nothing left to fill in', (folder) => {
    const t = translator(copyOf(folder)) as unknown as (key: string) => unknown;
    const broken = used.filter((key) => {
      const value = t(key);

      return value === key || (typeof value === 'string' && value.includes('{{'));
    });

    expect(broken).toEqual([]);
  });

  it.each(LOCALE_FOLDERS)('has words for every choice in %s', (folder) => {
    const t = translator(copyOf(folder));
    const empty = GUIDE_SCREENS.flatMap(entriesOf).filter(
      (entry) => entry.choices && resolveChoices(t, entry.choices).length === 0
    );

    expect(empty.map(({ id }) => id)).toEqual([]);
  });
});

describe('guide addresses', () => {
  const routes = websiteRoutes as Record<string, { path: string }>;

  it('registers every page in every language', () => {
    expect(routes.guide.path).toBe(GUIDE_PATH);

    for (const page of [FIND_YOUR_WAY, ...SETTINGS_GUIDE_PAGES]) {
      expect(routes[page.routeKey].path).toBe(guidePath(page.slug));
      expect(hreflangAlternatePaths(guidePath(page.slug)).length).toBeGreaterThan(
        WEBSITE_LOCALES.length
      );
    }

    expect(GUIDE_PAGES.map(({ slug }) => slug).sort()).toEqual(
      Object.values(routes)
        .filter((route) => route.path.startsWith(`${GUIDE_PATH}/`))
        .map((route) => route.path.slice(GUIDE_PATH.length + 1))
        .sort()
    );
  });

  it('gives every anchor on a page its own name', () => {
    const pages = [
      ...SETTINGS_GUIDE_PAGES.map((page) =>
        page.groups.flatMap((group) =>
          group.screens.flatMap((screen) => [screen.id, ...entriesOf(screen).map(({ id }) => id)])
        )
      ),
      GUIDE_TASK_GROUPS.flatMap((group) => [group.id, ...group.tasks.map(({ id }) => id)]),
    ];

    for (const anchors of pages) {
      expect(anchors.filter((id, index) => anchors.indexOf(id) !== index)).toEqual([]);
    }
  });

  it('picks the popular tasks from the list', () => {
    const ids = GUIDE_TASK_GROUPS.flatMap((group) => group.tasks.map(({ id }) => id));

    expect(POPULAR_TASKS.filter((id) => !ids.includes(id))).toEqual([]);
  });
});

describe('guide search', () => {
  const items = buildGuideSearch(translator(copyOf('en-us')));
  const first = (query: string) => searchGuide(items, query)[0]?.key;

  it('puts a setting whose name matches first', () => {
    expect(first('quiet hours')).toBe('quiet-hours');
    expect(first('energy unit')).toBe('energy-unit');
    expect(first('optical')).toBe('optical-transfer');
  });

  it('finds a setting by what it offers, not only by its name', () => {
    expect(searchGuide(items, 'kilojoules').map(({ key }) => key)).toContain('energy-unit');
    expect(searchGuide(items, 'barbell plate').map(({ key }) => key)).toContain('plates');
  });

  it('ignores case and accents and answers nothing to an empty search', () => {
    const french = buildGuideSearch(translator(copyOf('fr-fr')));

    expect(searchGuide(french, 'UNITE').length).toBeGreaterThan(0);
    expect(searchGuide(items, '   ')).toEqual([]);
    expect(searchGuide(items, 'zzzz')).toEqual([]);
  });
});

describe('guide pictures', () => {
  const { PICTURES, guideImages } = require('../../../../scripts/generate-guide-images') as {
    PICTURES: Record<string, string>;
    guideImages: (exists?: (file: string) => boolean) => { source: string; output: string }[];
  };

  it('makes one of each per language from a capture that exists', () => {
    expect(Object.keys(PICTURES).sort()).toEqual(GUIDE_PICTURES.map(({ file }) => file).sort());
    expect(guideImages()).toHaveLength(WEBSITE_LOCALES.length * GUIDE_PICTURES.length);
    expect(guideImages().filter(({ source }) => !fs.existsSync(source))).toEqual([]);
  });

  it('falls back to the English capture for a language without its own', () => {
    const sources = guideImages((file) => file.includes('de-DE')).map(({ source }) => source);

    expect(sources.filter((source) => source.includes('de-DE'))).toHaveLength(
      GUIDE_PICTURES.length
    );
    expect(sources.filter((source) => source.includes('en-US'))).toHaveLength(
      (WEBSITE_LOCALES.length - 1) * GUIDE_PICTURES.length
    );
  });
});
