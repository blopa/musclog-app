import { SETTINGS } from '../settingDefinitions';
import {
  DEFAULT_FOOD_QUICK_ACTIONS,
  FOOD_QUICK_ACTIONS,
  parseFoodQuickActions,
  selectFoodQuickAction,
  serializeFoodQuickActions,
} from '../settings';

describe('food quick action setting', () => {
  it('defaults to the current three actions and accepts any three unique options in order', () => {
    expect(parseFoodQuickActions(undefined)).toEqual(['scan', 'search', 'myMeals']);
    expect(parseFoodQuickActions('saved,planner,batch')).toEqual(['saved', 'planner', 'batch']);
    for (const action of FOOD_QUICK_ACTIONS) {
      const others = FOOD_QUICK_ACTIONS.filter((option) => option !== action).slice(0, 2);
      const choices = [others[0], action, others[1]];
      expect(parseFoodQuickActions(serializeFoodQuickActions(choices))).toEqual(choices);
    }
  });

  it('swaps an already selected action and replaces a slot with an unselected action', () => {
    expect(selectFoodQuickAction(DEFAULT_FOOD_QUICK_ACTIONS, 0, 'myMeals')).toEqual([
      'myMeals',
      'search',
      'scan',
    ]);
    expect(selectFoodQuickAction(DEFAULT_FOOD_QUICK_ACTIONS, 1, 'planner')).toEqual([
      'scan',
      'planner',
      'myMeals',
    ]);
  });

  it('falls back for malformed values and round trips through serialization', () => {
    expect(parseFoodQuickActions('scan,scan,myMeals')).toEqual(DEFAULT_FOOD_QUICK_ACTIONS);
    expect(parseFoodQuickActions('scan,search')).toEqual(DEFAULT_FOOD_QUICK_ACTIONS);
    expect(parseFoodQuickActions('scan,unknown,myMeals')).toEqual(DEFAULT_FOOD_QUICK_ACTIONS);
    const serialized = serializeFoodQuickActions(['external', 'quick', 'saved']);
    expect(parseFoodQuickActions(serialized)).toEqual(['external', 'quick', 'saved']);
  });

  it('stores the default in the setting definition', () => {
    expect(SETTINGS.foodQuickActions.defaultValue).toBe('scan,search,myMeals');
  });
});
