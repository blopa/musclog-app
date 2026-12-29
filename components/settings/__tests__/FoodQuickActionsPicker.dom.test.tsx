import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { FoodQuickActionsPicker } from '@/components/settings/FoodQuickActionsPicker';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';

type MenuItem = { title: string; description: string; selected: boolean; onPress: () => void };

jest.mock('@/hooks/useSettings', () => ({ useSettings: jest.fn() }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ iconSize: { md: 20 }, colors: { accent: { primary: 'black' } } }),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn(), updateSettingValues: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('platework/src/components/PickerButton', () => ({
  PickerButton: ({ label, onPress }: { label: string; onPress: () => void }) => {
    const { Pressable, Text } = require('react-native');
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
        <Text>{label}</Text>
      </Pressable>
    );
  },
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({ visible, items }: { visible: boolean; items: MenuItem[] }) => {
    const { Pressable, Text } = require('react-native');
    return visible
      ? items.map((item) => (
          <Pressable
            key={item.title}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            onPress={item.onPress}
          >
            <Text>{item.selected ? `selected:${item.title}` : item.title}</Text>
            <Text>{item.description}</Text>
          </Pressable>
        ))
      : null;
  },
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options?.number ? `${key}:${options.number}` : key,
  }),
}));

const mockSettings = useSettings as jest.Mock;
const get = SettingsService.get as jest.Mock;
const update = SettingsService.updateSettingValues as jest.Mock;

describe('FoodQuickActionsPicker', () => {
  let stored: string;
  let writtenType: string;

  beforeEach(() => {
    jest.clearAllMocks();
    stored = 'scan,search,myMeals';
    mockSettings.mockImplementation(() => ({ foodQuickActions: stored }));
    get.mockImplementation(async () => stored);
    update.mockImplementation(async (writer: () => Promise<{ type: string; value: string }[]>) => {
      const [row] = await writer();
      writtenType = row.type;
      stored = row.value;
    });
  });

  it('shows the default three buttons and offers every action', () => {
    render(<FoodQuickActionsPicker visible />);
    expect(screen.getByLabelText('food.actions.scanBarcode')).toBeTruthy();
    expect(screen.getByLabelText('food.actions.searchFood')).toBeTruthy();
    expect(screen.getByLabelText('food.actions.myMeals')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('food.actions.scanBarcode'));
    expect(screen.getByText('food.actions.myMealsDescription')).not.toBeNull();
    expect(
      screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))
    ).toEqual([
      'food.actions.scanBarcode',
      'food.actions.searchFood',
      'food.actions.myMeals',
      'food.addFoodModal.searchFood.title',
      'food.addFoodModal.scanBarcode.title',
      'food.addFoodModal.aiCamera.title',
      'food.addFoodModal.externalLog.title',
      'food.addFoodModal.createCustomFood',
      'food.addFoodModal.trackCustomMeal',
      'food.addFoodModal.quickTrackMeal',
      'meals.prep.logFromBatch',
      'meals.prep.planningTitle',
      'food.addFoodModal.trackFromSaved',
      'food.actions.myMeals',
    ]);
  });

  it('persists a new action and swaps existing assignments in order', async () => {
    const view = render(<FoodQuickActionsPicker visible />);
    fireEvent.click(screen.getByLabelText('food.actions.scanBarcode'));
    fireEvent.click(screen.getByLabelText('meals.prep.planningTitle'));
    await waitFor(() => expect(stored).toBe('planner,search,myMeals'));
    expect(writtenType).toBe(SETTINGS.foodQuickActions.type);
    expect(get).toHaveBeenCalledWith(SETTINGS.foodQuickActions);
    view.rerender(<FoodQuickActionsPicker visible />);
    expect(
      screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))
    ).toEqual(['meals.prep.planningTitle', 'food.actions.searchFood', 'food.actions.myMeals']);
    fireEvent.click(screen.getByLabelText('meals.prep.planningTitle'));
    fireEvent.click(screen.getByLabelText('food.addFoodModal.searchFood.title'));
    await waitFor(() => expect(stored).toBe('search,planner,myMeals'));
    view.rerender(<FoodQuickActionsPicker visible />);
    expect(
      screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))
    ).toEqual(['food.actions.searchFood', 'meals.prep.planningTitle', 'food.actions.myMeals']);
  });

  it('closes the menu when the parent becomes hidden', () => {
    const view = render(<FoodQuickActionsPicker visible />);
    fireEvent.click(screen.getByLabelText('food.actions.scanBarcode'));
    view.rerender(<FoodQuickActionsPicker visible={false} />);
    expect(screen.queryByLabelText('food.addFoodModal.searchFood.title')).toBeNull();
  });
});
