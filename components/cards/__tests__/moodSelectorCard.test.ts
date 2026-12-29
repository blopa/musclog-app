jest.mock('platework/src/skin/SkinBox', () => ({ SkinPressable: () => null }));
jest.mock('platework/src/skin/SkinSurface', () => ({ SkinSurface: () => null }));
jest.mock('platework/src/components/Slider', () => ({ Slider: () => null }));
jest.mock('platework/src/components/GenericCard', () => ({ GenericCard: () => null }));

import { showMoodCaptions } from '@/components/cards/MoodSelectorCard';

describe('showMoodCaptions', () => {
  it('keeps the captions on a phone at the default text size', () => {
    expect(showMoodCaptions(360, 1)).toBe(true);
    expect(showMoodCaptions(344, 1)).toBe(true);
  });

  it('drops them where five translated words no longer fit, however large text arrives', () => {
    expect(showMoodCaptions(360, 1.3)).toBe(false);
    expect(showMoodCaptions(264, 1)).toBe(false);
  });
});
