import {
  BALANCE_SCORE_SOURCES,
  HOME_BALANCE_SCORES_OPTIONS,
  HOME_BALANCE_SCORES_SETTING_TYPE,
  parseHomeBalanceScores,
} from '@/constants/settings';
import { SETTINGS } from '@/constants/settingDefinitions';

describe('home balance scores setting', () => {
  it('uses the home_balance_scores storage key', () => {
    expect(HOME_BALANCE_SCORES_SETTING_TYPE).toBe('home_balance_scores');
    expect(SETTINGS.homeBalanceScores.type).toBe('home_balance_scores');
  });

  it('defaults to none', () => {
    expect(SETTINGS.homeBalanceScores.defaultValue).toBe('none');
    expect(parseHomeBalanceScores(undefined)).toBe('none');
    expect(parseHomeBalanceScores(null)).toBe('none');
    expect(parseHomeBalanceScores('')).toBe('none');
    expect(parseHomeBalanceScores('bogus')).toBe('none');
  });

  it('lists none, training, diet and both', () => {
    expect(BALANCE_SCORE_SOURCES).toEqual(['training', 'diet']);
    expect(HOME_BALANCE_SCORES_OPTIONS).toEqual(['none', 'training', 'diet', 'both']);
  });

  it.each(HOME_BALANCE_SCORES_OPTIONS)('round-trips %s', (option) => {
    expect(parseHomeBalanceScores(option)).toBe(option);
  });
});
