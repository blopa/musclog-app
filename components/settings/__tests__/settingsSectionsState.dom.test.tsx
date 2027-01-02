import { render, screen } from '@testing-library/react';

import { FoodDiarySettingsSection } from '@/components/settings/FoodDiarySettingsSection';
import { HomeSettingsSection } from '@/components/settings/HomeSettingsSection';

const mockSettings: Record<string, unknown> = {};

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => mockSettings,
}));
jest.mock('@/hooks/useAvailableHomeActions', () => ({
  useAvailableHomeActions: () => ['start_workout', 'track_food', 'scan_barcode'],
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      accent: { primary: '#000' },
      tint: { primary20: '#000', info10: '#000' },
      status: { info: '#000' },
      text: { secondary: '#000' },
      background: { tint: '#000' },
    },
    iconSize: { xl: 20 },
  }),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: jest.fn() },
}));
jest.mock('@/components/BottomPopUp', () => ({ BottomPopUp: () => null }));
jest.mock('@/components/modals/ManageSupplementsModal', () => ({
  ManageSupplementsModal: () => null,
}));
jest.mock('@/components/settings/FoodQuickActionsPicker', () => ({
  FoodQuickActionsPicker: () => null,
}));
jest.mock('@/components/home/HomeActionsPicker', () => ({ HomeActionsPicker: () => null }));
jest.mock('@/hooks/useSubModalVisibility', () => ({
  useSubModalVisibility: () => [false, jest.fn()],
}));
jest.mock('platework/src/components/ListGroup', () => ({
  ListGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/SectionLabel', () => ({
  SectionLabel: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/IconBadge', () => ({ IconBadge: () => null }));
jest.mock('platework/src/components/ToggleInput', () => ({ ToggleInput: () => null }));
jest.mock('platework/src/components/OptionsMultiSelector/OptionsMultiSelector', () => ({
  OptionsMultiSelector: () => null,
}));
jest.mock('platework/src/components/SettingsCard', () => ({
  SettingsCard: ({ title, subtitle }: { title: string; subtitle?: string }) => (
    <div>
      <span>{title}</span>
      <span>{subtitle}</span>
    </div>
  ),
}));
jest.mock('@/components/settings/DayStartSetting', () => ({ DayStartSetting: () => null }));
jest.mock('@/components/settings/ChoiceSetting', () => ({
  ChoiceSetting: ({ title, value }: { title: string; value: string }) => (
    <div>
      <span>{title}</span>
      <span>{`choice:${value}`}</span>
    </div>
  ),
}));

const baseSettings = {
  trackingFocus: 'both',
  showHomeSteps: false,
  homeHeatmaps: 'none',
  homeHeatmapLayout: 'full',
  homeBalanceScores: 'none',
  showDailyMoodPrompt: false,
  showDailyWaterPrompt: false,
  showDailySupplementPrompt: false,
  homeSummaryCard: 'daily_summary',
  homeActions: ['start_workout', 'track_food'],
  foodDiaryCompact: false,
  dayStartMinutes: 0,
  foodDiaryGrouping: 'categories',
  intuitiveEatingMode: false,
  nutritionDisplay: '11111',
};

function setSettings(overrides: Partial<typeof baseSettings>) {
  Object.assign(mockSettings, baseSettings, overrides);
}

describe('FoodDiarySettingsSection', () => {
  beforeEach(() => {
    setSettings({});
  });

  it('shows every macro as selected when the display setting selects all', () => {
    render(<FoodDiarySettingsSection visible={true} />);

    expect(screen.getByText('settings.nutritionDisplay.allSelected')).toBeTruthy();
  });

  it('follows the context value when nutritionDisplay changes on rerender', () => {
    const { rerender } = render(<FoodDiarySettingsSection visible={true} />);

    setSettings({ nutritionDisplay: '10000' });
    rerender(<FoodDiarySettingsSection visible={true} />);

    expect(screen.queryByText('settings.nutritionDisplay.allSelected')).toBeNull();
    expect(screen.getByText('settings.nutritionDisplay.selected')).toBeTruthy();
  });
});

describe('HomeSettingsSection', () => {
  beforeEach(() => {
    setSettings({});
  });

  it('shows the summary card from the context value', () => {
    render(<HomeSettingsSection visible={true} />);

    expect(screen.getByText('choice:daily_summary')).toBeTruthy();
  });

  it('follows the context value when homeSummaryCard changes on rerender', () => {
    const { rerender } = render(<HomeSettingsSection visible={true} />);

    setSettings({ homeSummaryCard: 'weekly_streak' });
    rerender(<HomeSettingsSection visible={true} />);

    expect(screen.getByText('choice:weekly_streak')).toBeTruthy();
    expect(screen.queryByText('choice:daily_summary')).toBeNull();
  });

  it('shows the home actions from the context value when homeActions changes', () => {
    const { rerender } = render(<HomeSettingsSection visible={true} />);

    expect(screen.queryByText(/home\.actions\.scanBarcode/)).toBeNull();

    setSettings({ homeActions: ['scan_barcode'] });
    rerender(<HomeSettingsSection visible={true} />);

    expect(screen.queryByText('settings.homeActions.editActions')).toBeNull();
    expect(screen.getByText(/home\.actions\.scanBarcode/)).toBeTruthy();
  });
});
