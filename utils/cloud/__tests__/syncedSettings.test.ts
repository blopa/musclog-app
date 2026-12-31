import { ENCRYPTED_SETTING_TYPES, SETTINGS } from '@/constants/settingDefinitions';
import * as settingConstants from '@/constants/settings';
import { isSyncedSetting, SETTING_RULES } from '@/utils/cloud/syncedSettings';

const knownTypes = [
  ...new Set<string>([
    ...Object.entries(settingConstants)
      .filter(([name]) => name.endsWith('_SETTING_TYPE'))
      .map(([, value]) => String(value)),
    ...Object.values(SETTINGS).map(({ type }) => type),
  ]),
];

const ruledTypes = Object.keys(SETTING_RULES);

describe('SETTING_RULES', () => {
  it('has a rule for every setting type', () => {
    expect(knownTypes.filter((type) => !ruledTypes.includes(type))).toEqual([]);
  });

  it('has no rule for an unknown setting type', () => {
    expect(ruledTypes.filter((type) => !knownTypes.includes(type))).toEqual([]);
  });

  it('never syncs an encrypted setting', () => {
    expect(ENCRYPTED_SETTING_TYPES.length).toBeGreaterThan(0);
    expect(ENCRYPTED_SETTING_TYPES.filter(isSyncedSetting)).toEqual([]);
  });

  it.each(['api_key', 'cycle', 'consent', 'lock'])('never syncs a %s setting', (word) => {
    const matching = knownTypes.filter((type) => type.includes(word));

    expect(matching.length).toBeGreaterThan(0);
    expect(matching.filter(isSyncedSetting)).toEqual([]);
  });

  it('does not sync an unknown setting type', () => {
    expect(isSyncedSetting('made_up_setting')).toBe(false);
  });

  it('syncs a setting that belongs to the account', () => {
    expect(isSyncedSetting(settingConstants.UNITS_SETTING_TYPE)).toBe(true);
  });
});
