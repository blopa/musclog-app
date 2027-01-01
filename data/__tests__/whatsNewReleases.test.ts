import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { WHATS_NEW_MAX_PAGES } from '@/constants/whatsNew';
import { VOICE_TOOLS } from '@/utils/voiceCommand/tools';
import { VOICE_ACTION_TOOLS, type VoiceActionTool } from '@/utils/voiceCommand/types';
import { WHATS_NEW_ACTION_CATALOG } from '@/utils/whatsNew/catalog';
import { selectReplayFlow } from '@/utils/whatsNew/flow';
import { parseWhatsNewRelease } from '@/utils/whatsNew/schema';
import { compareVersions } from '@/utils/whatsNew/version';

import { WHATS_NEW_RELEASE_FILES, whatsNewReleases } from '../whatsNew/releases';

const ADDED_AFTER_2_18_15: readonly VoiceActionTool[] = ['log_measurement', 'log_body_fat'];

const root = join(__dirname, '../..');
test('registers every release file exactly once with valid content', () => {
  expect(Object.keys(WHATS_NEW_RELEASE_FILES).sort()).toEqual(
    readdirSync(join(root, 'data/whatsNew'))
      .filter((name) => name.endsWith('.json'))
      .sort()
  );
  expect(new Set(whatsNewReleases.map((r) => r.version)).size).toBe(whatsNewReleases.length);
  for (const [name, raw] of Object.entries(WHATS_NEW_RELEASE_FILES)) {
    const result = parseWhatsNewRelease(raw, name);
    expect(result.issues).toEqual([]);
    expect(result.release?.version + '.json').toBe(name);
    expect(result.release!.pages.length).toBeLessThanOrEqual(WHATS_NEW_MAX_PAGES);
    const inspect = (value: unknown) => {
      if (!value || typeof value !== 'object') {
        return;
      }
      for (const [key, child] of Object.entries(value)) {
        if (key === 'supersededIn') {
          expect(compareVersions(child as string, raw.version)).toBe(1);
        }
        inspect(child);
      }
    };
    inspect(raw);
  }
});
test('always has something to replay, whatever is true about the person', () => {
  const currentVersion = whatsNewReleases
    .map((r) => r.version)
    .sort(compareVersions)
    .at(-1)!;

  expect(selectReplayFlow({ releases: whatsNewReleases, currentVersion }).pages).not.toHaveLength(
    0
  );
});
test.each(['en-us', 'es-es', 'nl-nl', 'pt-br', 'ru-ru'])(
  'resolves every JSON translation key in %s',
  (locale) => {
    const copy = JSON.parse(
      readFileSync(join(root, 'lang/locales', locale, 'whatsNew.json'), 'utf8')
    );
    const visit = (value: unknown) => {
      if (!value || typeof value !== 'object') {
        return;
      }
      for (const [key, child] of Object.entries(value)) {
        if (key.endsWith('Key')) {
          const text = (child as string).split('.').reduce((obj, segment) => obj?.[segment], copy);
          expect(typeof text).toBe('string');
          expect(text.length).toBeGreaterThan(0);
        } else {
          visit(child);
        }
      }
    };
    visit(WHATS_NEW_RELEASE_FILES);
  }
);

describe('the AI setup page of 2.15.2', () => {
  const release = whatsNewReleases.find((candidate) => candidate.version === '2.15.2');
  const page = release?.pages.find((candidate) => candidate.id === 'aiSetup');

  it('is part of the release and leads with a headline the intro can list', () => {
    expect(page).toBeDefined();
    expect(page?.blocks[0]).toMatchObject({
      type: 'info',
      titleKey: 'whatsNew.releases.v2_15_2.aiSetup.title',
    });
  });

  it('ends with an action that opens the AI profile update, not a modal', () => {
    const action = page?.blocks.find((block) => block.type === 'action');

    expect(action).toMatchObject({ type: 'action', action: 'openProfileAiSetup' });
    expect(WHATS_NEW_ACTION_CATALOG.openProfileAiSetup).toEqual({
      kind: 'route',
      route: '/app/onboarding/ai-setup?mode=profile',
    });
  });
});

describe('the coach persona page of 2.15.2', () => {
  const release = whatsNewReleases.find((candidate) => candidate.version === '2.15.2');
  const page = release?.pages.find((candidate) => candidate.id === 'coachPersona');

  it('is part of the release, leads with a headline the intro can list and has no gate', () => {
    expect(page).toBeDefined();
    expect(page?.blocks[0]).toMatchObject({
      type: 'info',
      titleKey: 'whatsNew.releases.v2_15_2.coachPersona.title',
    });
    expect(page?.requires).toBeUndefined();
  });

  it('is a single screen, with the copy covering presets, a custom coach and voice-only changes', () => {
    expect(page?.blocks.map((block) => block.id)).toEqual(['coachPersona']);

    const copy = JSON.parse(readFileSync(join(root, 'lang/locales/en-us/whatsNew.json'), 'utf8'));
    const { description } = copy.whatsNew.releases.v2_15_2.coachPersona;
    expect(description).toMatch(/Dracula/);
    expect(description).toMatch(/write your own/);
    expect(description).toMatch(/Only the wording changes/);
  });
});

describe('the pages of 2.16.0', () => {
  const release = whatsNewReleases.find((candidate) => candidate.version === '2.16.0');
  const feature = (id: string) => release?.pages.find((candidate) => candidate.id === id);

  it.each([
    ['importHistory', 'writing', 'openWorkoutImport'],
    ['yearInReview', 'trophy', 'openYearInReview'],
    ['strengthLevels', 'flex', 'openProgress'],
    ['trainingLoad', 'magnify', 'openProgress'],
  ])(
    '%s has a pose, one filled button into the feature (above the fold) and a list of what it does',
    (id, pose, action) => {
      const blocks = feature(id)?.blocks ?? [];

      expect(blocks.map((block) => block.type)).toEqual(['info', 'action', 'featureList']);
      expect(blocks[0]).toMatchObject({ type: 'info', pose });
      expect(blocks[1]).toMatchObject({ type: 'action', action, primary: true });
      const list = blocks[2] as Extract<(typeof blocks)[number], { type: 'featureList' }>;
      expect(list.items).toHaveLength(3);
      expect(list.items.every((item) => item.action === undefined)).toBe(true);
    }
  );

  it('opens the import flow in place, as a modal inside the tour', () => {
    expect(WHATS_NEW_ACTION_CATALOG.openWorkoutImport).toEqual({ kind: 'modal' });
  });

  it('rejects a primary flag that is not a boolean', () => {
    const { issues } = parseWhatsNewRelease(
      {
        version: '2.16.0',
        pages: [
          {
            id: 'p',
            blocks: [
              {
                id: 'a',
                type: 'action',
                action: 'openProgress',
                labelKey: 'whatsNew.x',
                primary: 'yes',
              },
            ],
          },
        ],
      },
      '2.16.0.json'
    );

    expect(issues).toContain('2.16.0.json.pages[0].blocks[0]: primary must be a boolean');
  });
});

describe('the page of 2.17.5', () => {
  const release = whatsNewReleases.find((candidate) => candidate.version === '2.17.5');
  const page = release?.pages.find((candidate) => candidate.id === 'premium');

  it('is a Premium page gated by the premium condition', () => {
    expect(release?.pages).toHaveLength(1);
    expect(page?.requires).toBe('premium');
  });

  it('has an info block, one primary button that opens Premium and three highlights', () => {
    const blocks = page?.blocks ?? [];
    expect(blocks.map((block) => block.type)).toEqual(['info', 'action', 'featureList']);
    const action = blocks[1] as { action: string; primary?: boolean };
    expect(action.action).toBe('openPremium');
    expect(action.primary).toBe(true);
    expect((blocks[2] as { items: unknown[] }).items).toHaveLength(3);
    expect(WHATS_NEW_ACTION_CATALOG.openPremium).toEqual({ kind: 'modal' });
  });

  it('opens on its own Premium banner, gated like the page, with three promises', () => {
    expect(release?.intro).toMatchObject({
      titleKey: 'whatsNew.releases.v2_17_5.intro.title',
      pose: 'iron',
      requires: 'premium',
    });
    expect(release?.intro?.items).toHaveLength(3);

    const copy = JSON.parse(readFileSync(join(root, 'lang/locales/en-us/whatsNew.json'), 'utf8'));
    const { description } = copy.whatsNew.releases.v2_17_5.intro;
    expect(description).toMatch(/first and last time/);
    expect(description).toMatch(/100% free/);
  });
});

describe('the on-device AI page of 2.18.0', () => {
  const release = whatsNewReleases.find((candidate) => candidate.version === '2.18.0');
  const page = release?.pages.find((candidate) => candidate.id === 'onDeviceAi');

  it('is gated on local AI being available and leads with its headline', () => {
    expect(page?.requires).toBe('onDeviceAiPossible');
    expect(page?.blocks[0]).toMatchObject({
      type: 'info',
      titleKey: 'whatsNew.releases.v2_18_0.onDeviceAi.title',
    });
  });

  it('opens the on-device AI setup from one primary action, back to Settings', () => {
    const action = page?.blocks.find((block) => block.type === 'action');

    expect(action).toMatchObject({ type: 'action', action: 'openOnDeviceAiSetup', primary: true });
    expect(WHATS_NEW_ACTION_CATALOG.openOnDeviceAiSetup).toEqual({
      kind: 'route',
      route: '/app/onboarding/on-device-ai?nextRoute=%2Fapp%2Fsettings',
    });
  });
});

describe('the voice tour of 2.18.15', () => {
  const release = whatsNewReleases.find((candidate) => candidate.version === '2.18.15');
  const blocks = release?.pages.flatMap((page) => page.blocks) ?? [];

  it('is two pages after its own headline, with no promises, so the intro lists the pages', () => {
    expect(release?.pages.map((page) => page.id)).toEqual(['phrases', 'hold']);
    expect(release?.intro).toMatchObject({
      titleKey: 'whatsNew.releases.v2_18_15.intro.title',
      pose: 'celebrating',
      icon: 'mic',
    });
    expect(release?.intro?.items).toBeUndefined();
  });

  it('has one sentence to try for every voice tool, each saying what the tool says it does', () => {
    const phrases = blocks.find((block) => block.type === 'phrases');
    const ids = phrases?.type === 'phrases' ? phrases.items.map((item) => item.id) : [];
    const tools = VOICE_ACTION_TOOLS.filter((tool) => !ADDED_AFTER_2_18_15.includes(tool)).map(
      (tool) => VOICE_TOOLS[tool].labelKey.split('.').pop()
    );

    expect([...ids].sort()).toEqual([...tools].sort());
  });

  it('draws the hold gesture around its one highlighted step, then offers the button', () => {
    const steps = blocks.find((block) => block.type === 'steps');
    const items = steps?.type === 'steps' ? steps.items : [];

    expect(items.map((item) => item.id)).toEqual(['lock', 'speak', 'cancel']);
    expect(items.filter((item) => item.highlight).map((item) => item.id)).toEqual(['speak']);
    expect(release?.pages[1].blocks.map((block) => block.type)).toEqual([
      'steps',
      'choice',
      'featureList',
    ]);
  });
});

describe('the theme style page of 2.20.19', () => {
  const release = whatsNewReleases.find((candidate) => candidate.version === '2.20.19');
  const page = release?.pages.find((candidate) => candidate.id === 'themeStyle');

  it('has a single themeStyle page with an info block and two choice blocks', () => {
    expect(release?.pages).toHaveLength(1);
    expect(page).toBeDefined();
    expect(page?.blocks.map((block) => block.type)).toEqual(['info', 'choice', 'choice']);
  });

  it('targets themePlated and themeBackground in its two choice blocks', () => {
    const choices = (page?.blocks ?? []).filter(
      (block): block is Extract<typeof block, { type: 'choice' }> => block.type === 'choice'
    );
    expect(choices.map((block) => block.setting)).toEqual(['themePlated', 'themeBackground']);
  });
});

describe('the meal planning tour of 2.22.2', () => {
  const release = whatsNewReleases.find((candidate) => candidate.version === '2.22.2');
  const blocksOf = (id: string) => release?.pages.find((page) => page.id === id)?.blocks ?? [];

  it('is three ungated pages: meal planning, ideas and food shortcuts', () => {
    expect(release?.pages.map((page) => page.id)).toEqual([
      'mealPlanning',
      'mealIdeas',
      'foodQuickActions',
    ]);
    expect(release?.pages.every((page) => page.requires === undefined)).toBe(true);
    expect(release?.intro).toBeUndefined();
  });

  it('introduces the configurable Food screen shortcuts', () => {
    expect(blocksOf('foodQuickActions')).toEqual([
      {
        id: 'foodQuickActions',
        type: 'info',
        icon: 'list',
        pose: 'thinking',
        preview: 'foodQuickActions',
        titleKey: 'whatsNew.releases.v2_22_2.foodQuickActions.title',
        descriptionKey: 'whatsNew.releases.v2_22_2.foodQuickActions.description',
      },
    ]);
  });

  it('puts one filled button above a list of three things, like the other feature pages', () => {
    const blocks = blocksOf('mealPlanning');

    expect(blocks.map((block) => block.type)).toEqual(['info', 'action', 'featureList']);
    expect(blocks[1]).toMatchObject({ type: 'action', action: 'openFood', primary: true });
    const list = blocks[2] as Extract<(typeof blocks)[number], { type: 'featureList' }>;
    expect(list.items).toHaveLength(3);
  });

  it('opens the Food screen by route, so the nutrition lock still covers the planner', () => {
    expect(WHATS_NEW_ACTION_CATALOG.openFood).toEqual({
      kind: 'route',
      route: '/app/nutrition/food',
    });
  });

  it('lists suggestions, budgets and the assistant hand-off on the second page', () => {
    const blocks = blocksOf('mealIdeas');
    const list = blocks.find((block) => block.type === 'featureList');

    expect(blocks.map((block) => block.type)).toEqual(['info', 'featureList']);
    expect(list?.type === 'featureList' ? list.items.map((item) => item.id) : []).toEqual([
      'suggest',
      'budgets',
      'assistant',
    ]);
  });
});
