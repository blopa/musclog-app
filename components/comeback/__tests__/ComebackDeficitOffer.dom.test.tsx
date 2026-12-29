import { isDeficitOfferDue } from '@/components/comeback/ComebackDeficitOffer';
import { type ComebackState, DEFAULT_COMEBACK_STATE } from '@/utils/comeback/comebackState';
import { pauseComeback } from '@/utils/comeback/comebackPause';

jest.mock('@/context/SnackbarContext', () => ({ useSnackbar: () => ({}) }));
jest.mock('@/database/services/ComebackService', () => ({ ComebackService: {} }));
jest.mock('@/database/services/ComebackNutritionService', () => ({
  ComebackNutritionService: {},
}));
jest.mock('@/hooks/useEnergyUnit', () => ({ useEnergyUnit: () => ({}) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({ useFormatAppNumber: () => ({}) }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('platework/src/skin/SkinBox', () => ({ SkinBox: () => null }));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));

const running: ComebackState = {
  ...DEFAULT_COMEBACK_STATE,
  status: 'active',
  track: 'both',
  startedAt: 1,
  answers: { ...DEFAULT_COMEBACK_STATE.answers, nutritionGoal: 'loseSlowly' },
};

describe('isDeficitOfferDue', () => {
  it('offers the deficit to a running comeback', () => {
    expect(isDeficitOfferDue(running, 3)).toBe(true);
  });

  it('stays quiet while the comeback is paused', () => {
    expect(isDeficitOfferDue(pauseComeback(running, 2), 3)).toBe(false);
  });
});
