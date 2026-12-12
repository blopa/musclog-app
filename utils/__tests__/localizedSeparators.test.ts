import i18next from 'i18next';

import { describeExerciseRow } from '@/components/workout/describeExerciseRow';
import common from '@/lang/locales/en-us/common.json';
import workoutSettings from '@/lang/locales/en-us/workoutSettings.json';

describe('localized text joins', () => {
  const i18n = i18next.createInstance();

  beforeAll(async () => {
    await i18n.init({
      lng: 'en',
      resources: {
        en: { translation: { ...common, ...workoutSettings } },
        reversed: {
          translation: {
            common: { joinBullet: '{{second}} / {{first}}' },
            workoutSettings: { restrictions: { badge: { injury: 'Injury' } } },
          },
        },
      },
      interpolation: { escapeValue: false },
    });
  });

  it('interpolates both English separator templates', () => {
    const t = i18n.getFixedT('en');
    expect(t('common.joinBullet', { first: 'Squat', second: 'Injury' })).toBe('Squat • Injury');
    expect(t('common.joinDot', { first: 'Today', second: 'Ready' })).toBe('Today · Ready');
  });

  it('lets a locale reorder an exercise restriction and change the separator', () => {
    const t = i18n.getFixedT('reversed');
    expect(describeExerciseRow('Squat', 'injury', t)).toBe('Injury / Squat');
    expect(describeExerciseRow('Squat', undefined, t)).toBe('Squat');
  });
});
