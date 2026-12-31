import { act, fireEvent, render, screen } from '@testing-library/react';

import { CreateMealModal } from '@/components/modals/CreateMealModal';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import { resolveMeals } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import { NutritionService } from '@/database/services/NutritionService';
import { deleteMealImage } from '@/utils/file';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', intuitiveEatingMode: false, energyUnit: 'kcal' }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
const mockShowSnackbar = jest.fn();
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ mockShowSnackbar }),
}));
jest.mock('@/database/services/MealService', () => ({
  MealService: { saveMeal: jest.fn() },
  RecipeNestingError: class RecipeNestingError extends Error {},
}));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { logFoods: jest.fn() },
}));
jest.mock('@/database/services/syncMealPortionFromForm', () => ({
  syncMealPortionFromForm: jest.fn(),
}));
jest.mock('@/utils/file', () => ({ deleteMealImage: jest.fn(), saveMealImage: jest.fn() }));
jest.mock('@/database/services/mealResolution', () => ({
  resolveMeals: jest.fn(async () => new Map()),
}));
const mockDrafts = new Map<string, unknown>();
jest.mock('@/utils/drafts/draftStore', () => ({
  readDraftEntry: jest.fn(async (kind: string) =>
    mockDrafts.has(kind) ? { data: mockDrafts.get(kind), savedAt: 1 } : null
  ),
  writeDraft: jest.fn(async (kind: string, data: unknown) => {
    mockDrafts.set(kind, JSON.parse(JSON.stringify(data)));
  }),
  deleteDraft: jest.fn(async (kind: string) => {
    mockDrafts.delete(kind);
  }),
}));
jest.mock('@/utils/drafts/draftImages', () => ({
  toStoredImage: (uri?: string) => uri,
  fromStoredImage: (uri?: string) => uri,
}));
jest.mock('@/database/findLiveIds', () => ({
  findLiveIds: jest.fn(async (_table: string, ids: string[]) => new Set(ids)),
}));
jest.mock('@/utils/galleryImagePicker', () => ({ pickAndCropImageFromGallery: jest.fn() }));
jest.mock('@/utils/dateFnsLocale', () => ({ getDateFnsLocale: () => undefined }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/feedbackHaptics', () => ({
  confirmHaptic: jest.fn(),
  selectionHaptic: jest.fn(),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    footer,
    onClose,
  }: {
    children?: React.ReactNode;
    footer?: React.ReactNode;
    onClose: () => void;
  }) => (
    <div>
      <button onClick={onClose}>screen-close</button>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({
    visible,
    onClose,
    onConfirm,
  }: {
    visible: boolean;
    onClose: () => void;
    onConfirm: () => void;
  }) =>
    visible ? (
      <div>
        <p>common.discardChanges.title</p>
        <button onClick={onConfirm}>common.discardChanges.discard</button>
        <button onClick={onClose}>common.discardChanges.keepEditing</button>
      </div>
    ) : null,
}));
jest.mock('@/components/cards/FoodNutritionSectionCard', () => ({
  FoodNutritionSectionCard: () => null,
}));
jest.mock('platework/src/components/ScrollableChipRow', () => ({
  ScrollableChipRow: ({
    tabs,
    onTabChange,
  }: {
    tabs: { id: string; label: string }[];
    onTabChange: (id: string) => void;
  }) => (
    <div>
      {tabs.map((tab) => (
        <button key={tab.id} onClick={() => onTabChange(tab.id)}>
          {tab.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => null }));
jest.mock('@/components/modals/AddFoodItemToMealModal', () => ({
  AddFoodItemToMealModal: () => null,
}));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/TimePickerModal', () => ({
  TimePickerModal: ({
    visible,
    onTimeSelect,
    onClose,
  }: {
    visible: boolean;
    onTimeSelect: (time: Date) => void;
    onClose: () => void;
  }) =>
    visible ? (
      <div>
        <button onClick={() => onTimeSelect(new Date(2026, 0, 1, 14, 45, 0))}>pick-14-45</button>
        <button onClick={onClose}>close-time-picker</button>
      </div>
    ) : null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('@/components/modals/IngredientAmountSheet', () => ({
  IngredientAmountSheet: () => null,
}));
jest.mock('@/components/nutrition/NamesYouUseSheet', () => ({
  NamesYouUseSheet: ({
    visible,
    onClose,
    target,
  }: {
    visible: boolean;
    onClose: () => void;
    target: unknown;
  }) =>
    visible ? (
      <div data-testid="names-sheet">
        {JSON.stringify(target)}
        <button onClick={onClose}>names-close</button>
      </div>
    ) : null,
}));
jest.mock('@/components/nutrition/NamesYouUseRow', () => ({
  NamesYouUseRow: ({ count, onEdit }: { count: number | null; onEdit: () => void }) => (
    <button onClick={onEdit}>{`names-row:${count ?? 'none'}`}</button>
  ),
}));
const aliasList = {
  list: {
    entries: [
      { id: 'a1', key: 'rice', name: 'Rice' },
      { id: 'a2', key: 'arroz', name: 'Arroz' },
    ],
    ignoredReason: null,
  },
  hasError: false,
  refresh: jest.fn(),
};
const mockUseFoodAliases = jest.fn(() => aliasList);
jest.mock('@/hooks/useFoodAliases', () => ({
  useFoodAliases: (...args: unknown[]) => mockUseFoodAliases(...args),
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

const saveMeal = MealService.saveMeal as jest.Mock;
const logFoods = NutritionService.logFoods as jest.Mock;
const mealNameLabel = 'food.createMeal.mealName';
const mealNameRequired = 'food.createMeal.mealNameRequired';
const ingredientsRequired = 'food.createMeal.ingredientsRequired';
const quickTrackNameLabel = 'food.quickTrackMeal.mealName';
const quickTrackNameRequired = 'food.quickTrackMeal.mealNameRequired';

const savedMeal = {
  id: 'meal-1',
  name: 'Saved oats',
  imageUrl: 'file:///meals/saved.jpg',
  preparedWeightGrams: undefined,
} as unknown as Meal;

const oatsFood = {
  id: 'food-oats',
  name: 'Oats',
  resolvedNutritionBasis: 'per_gram',
  getNutrientsForAmount: () => ({ calories: 100, protein: 4, carbs: 20, fat: 2, fiber: 3 }),
  getBaseGramWeight: async () => 100,
} as unknown as Food;

beforeEach(() => {
  mockDrafts.clear();
});

describe('CreateMealModal validation', () => {
  beforeEach(() => {
    saveMeal.mockReset();
    logFoods.mockReset();
    mockShowSnackbar.mockReset();
  });

  it('shows the name and ingredients errors together and saves nothing', async () => {
    render(<CreateMealModal visible onClose={jest.fn()} />);

    await act(async () => {
      fireEvent.click(screen.getByText('food.createMeal.saveMeal'));
    });

    expect(screen.getByText(mealNameRequired)).toBeTruthy();
    expect(screen.getByText(ingredientsRequired)).toBeTruthy();
    expect(saveMeal).not.toHaveBeenCalled();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('clears the name error when the user types a name and keeps the ingredients error', async () => {
    render(<CreateMealModal visible onClose={jest.fn()} />);

    await act(async () => {
      fireEvent.click(screen.getByText('food.createMeal.saveMeal'));
    });
    fireEvent.change(screen.getByLabelText(mealNameLabel), { target: { value: 'Porridge' } });

    expect(screen.queryByText(mealNameRequired)).toBeNull();
    expect(screen.getByText(ingredientsRequired)).toBeTruthy();
  });

  it('shows the quick-track name error with an ingredient when saving to My meals with no name', async () => {
    render(
      <CreateMealModal
        visible
        mode="quickTrack"
        logDate={new Date(2026, 11, 7)}
        onClose={jest.fn()}
        initialFoods={[{ food: oatsFood, amount: 50 }]}
      />
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('switch'));
    });
    expect(screen.queryByText(quickTrackNameRequired)).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByText('food.quickTrackMeal.trackMeal'));
    });

    expect(screen.getByText(quickTrackNameRequired)).toBeTruthy();
    expect(saveMeal).not.toHaveBeenCalled();
    expect(logFoods).not.toHaveBeenCalled();
  });

  it('clears the quick-track name error when save to My meals is turned off', async () => {
    render(
      <CreateMealModal
        visible
        mode="quickTrack"
        logDate={new Date(2026, 11, 7)}
        onClose={jest.fn()}
        initialFoods={[{ food: oatsFood, amount: 50 }]}
      />
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('switch'));
    });
    await act(async () => {
      fireEvent.click(screen.getByText('food.quickTrackMeal.trackMeal'));
    });
    expect(screen.getByText(quickTrackNameRequired)).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('switch', { name: 'food.quickTrackMeal.saveToMyMeals' }));
    });

    expect(screen.queryByText(quickTrackNameRequired)).toBeNull();
    expect(screen.queryByLabelText(quickTrackNameLabel)).toBeNull();
  });
});

const DISCARD_TITLE = 'common.discardChanges.title';

describe('CreateMealModal discard guard', () => {
  beforeEach(() => {
    saveMeal.mockReset();
    logFoods.mockReset();
  });

  it('closes at once when nothing was typed', () => {
    const onClose = jest.fn();
    render(<CreateMealModal visible onClose={onClose} />);

    fireEvent.click(screen.getByText('screen-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(DISCARD_TITLE)).toBeNull();
  });

  it('asks before closing after the name was typed', async () => {
    const onClose = jest.fn();
    render(<CreateMealModal visible meal={savedMeal} onClose={onClose} />);
    await act(async () => {});
    fireEvent.change(screen.getByLabelText(mealNameLabel), { target: { value: 'Porridge' } });

    fireEvent.click(screen.getByText('screen-close'));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText(DISCARD_TITLE)).toBeTruthy();
  });

  it('closes when the discard is confirmed', async () => {
    const onClose = jest.fn();
    render(<CreateMealModal visible meal={savedMeal} onClose={onClose} />);
    await act(async () => {});
    fireEvent.change(screen.getByLabelText(mealNameLabel), { target: { value: 'Porridge' } });
    fireEvent.click(screen.getByText('screen-close'));

    fireEvent.click(screen.getByText('common.discardChanges.discard'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays open when the person keeps editing', async () => {
    const onClose = jest.fn();
    render(<CreateMealModal visible meal={savedMeal} onClose={onClose} />);
    await act(async () => {});
    fireEvent.change(screen.getByLabelText(mealNameLabel), { target: { value: 'Porridge' } });
    fireEvent.click(screen.getByText('screen-close'));

    fireEvent.click(screen.getByText('common.discardChanges.keepEditing'));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByText(DISCARD_TITLE)).toBeNull();
    expect(screen.getByLabelText(mealNameLabel)).toBeTruthy();
  });

  it('fills in the name carried over from a search and does not count it as a change', () => {
    const onClose = jest.fn();
    render(<CreateMealModal visible onClose={onClose} initialName="Porridge" />);

    expect((screen.getByLabelText(mealNameLabel) as HTMLInputElement).value).toBe('Porridge');

    fireEvent.click(screen.getByText('screen-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(DISCARD_TITLE)).toBeNull();
  });

  it('does not treat pre-filled ingredients as a change', async () => {
    const onClose = jest.fn();
    render(
      <CreateMealModal visible onClose={onClose} initialFoods={[{ food: oatsFood, amount: 50 }]} />
    );
    await act(async () => {});

    fireEvent.click(screen.getByText('screen-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(DISCARD_TITLE)).toBeNull();
  });
});

describe('CreateMealModal saved photo', () => {
  const remove = deleteMealImage as jest.Mock;

  beforeEach(() => {
    saveMeal.mockReset();
    remove.mockReset();
  });

  it('keeps the saved file when the person removes the photo and then discards', async () => {
    await act(async () => {
      render(<CreateMealModal visible meal={savedMeal} onClose={jest.fn()} />);
    });

    await act(async () => {
      fireEvent.click(screen.getByLabelText('common.a11y.removeImage'));
    });
    fireEvent.click(screen.getByText('screen-close'));
    await act(async () => {
      fireEvent.click(screen.getByText('common.discardChanges.discard'));
    });

    expect(remove).not.toHaveBeenCalledWith('file:///meals/saved.jpg');
  });
});

describe('CreateMealModal quick track amount', () => {
  it('forgets a typed amount once the basis changes', async () => {
    render(
      <CreateMealModal
        visible
        mode="quickTrack"
        logDate={new Date(2026, 11, 7)}
        onClose={jest.fn()}
        initialFoods={[{ food: oatsFood, amount: 50 }]}
      />
    );
    await act(async () => {});
    const choose = (basis: string) =>
      fireEvent.click(screen.getByText(`food.foodDetails.${basis}`));
    const shows = (amount: string) =>
      document.body.textContent?.includes(`${amount} food.foodDetails.serving`);
    choose('perServing');
    fireEvent.click(screen.getAllByLabelText('common.increaseValue').at(-1)!);
    expect(shows('1.5')).toBe(true);

    choose('byGrams');
    choose('perServing');

    expect(shows('1')).toBe(true);
    expect(shows('1.5')).toBe(false);
  });
});

describe('CreateMealModal draft', () => {
  const openMeal = async (props: Partial<React.ComponentProps<typeof CreateMealModal>> = {}) => {
    const onClose = jest.fn();
    const view = render(<CreateMealModal visible onClose={onClose} {...props} />);
    await act(async () => {});

    return { ...view, onClose };
  };

  const typeName = (name: string) =>
    fireEvent.change(screen.getByLabelText(mealNameLabel), { target: { value: name } });

  const nameValue = () => (screen.getByLabelText(mealNameLabel) as HTMLInputElement).value;

  beforeEach(() => {
    saveMeal.mockReset();
  });

  it('closes a new meal without asking and refills it next time', async () => {
    const first = await openMeal();
    typeName('Porridge');
    fireEvent.click(screen.getByText('screen-close'));

    expect(first.onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(DISCARD_TITLE)).toBeNull();
    first.unmount();

    await openMeal();

    expect(nameValue()).toBe('');
    expect(screen.getByText('common.draft.resume')).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.resume'));
    });
    expect(nameValue()).toBe('Porridge');
    expect(screen.getByText('common.draft.restored')).toBeTruthy();
  });

  it('refills a form that stayed mounted while closed', async () => {
    const view = await openMeal();
    typeName('Porridge');

    view.rerender(<CreateMealModal visible={false} onClose={view.onClose} />);
    await act(async () => {
      view.rerender(<CreateMealModal visible onClose={view.onClose} />);
    });

    expect(nameValue()).toBe('');
    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.resume'));
    });
    expect(nameValue()).toBe('Porridge');
    expect(screen.getByText('common.draft.restored')).toBeTruthy();
  });

  it('empties the form and forgets the draft on start over', async () => {
    const first = await openMeal();
    typeName('Porridge');
    first.unmount();
    await openMeal();
    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.resume'));
    });

    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.startOver'));
    });

    expect(nameValue()).toBe('');
    expect(screen.queryByText('common.draft.restored')).toBeNull();
    expect(mockDrafts.has('meal')).toBe(false);
  });

  it('leaves the unfinished draft alone and asks before closing a searched name', async () => {
    const first = await openMeal();
    typeName('Porridge');
    first.unmount();

    const second = await openMeal({ initialName: 'Pancakes' });

    expect(nameValue()).toBe('Pancakes');
    expect(screen.queryByText('common.draft.restored')).toBeNull();

    await act(async () => {
      typeName('Waffles');
    });
    fireEvent.click(screen.getByText('screen-close'));

    expect(second.onClose).not.toHaveBeenCalled();
    expect(screen.getByText(DISCARD_TITLE)).toBeTruthy();
    expect(mockDrafts.get('meal')).toEqual(expect.objectContaining({ mealName: 'Porridge' }));
  });

  it('drops the draft once the meal is saved', async () => {
    saveMeal.mockResolvedValue({ id: 'meal-2' });
    mockDrafts.set('meal', {
      mealName: '',
      mealDescription: '',
      nutritionBasis: 'per_recipe',
      recipeServingsCount: 1,
      defaultPortionName: '',
      servingGrams: 100,
      saveToMyMeals: false,
      amount: 0,
      ingredients: [
        {
          kind: 'food',
          localId: 'food-oats-1',
          foodId: 'food-oats',
          name: 'Oats',
          amount: 50,
          referenceGrams: 50,
          isPerServing: false,
          calories: 50,
          protein: 2,
          carbs: 10,
          fat: 1,
          fiber: 1.5,
        },
      ],
    });
    const view = await openMeal();
    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.resume'));
    });
    typeName('Porridge');

    await act(async () => {
      fireEvent.click(screen.getByText('food.createMeal.saveMeal'));
    });

    expect(view.onClose).toHaveBeenCalled();
    expect(mockDrafts.has('meal')).toBe(false);
  });
});

describe('CreateMealModal favourite choice', () => {
  const FAVORITE_LABEL = 'food.meals.manageMealData.addToFavorites';
  const favoriteSwitch = () => screen.getByRole('switch', { name: FAVORITE_LABEL });

  const oatsRow = {
    row: {
      id: 'meal-food-oats',
      foodId: 'food-oats',
      amount: 50,
      portionId: null,
      enteredUnit: null,
      enteredAmount: null,
    },
    food: oatsFood,
    referenceGrams: 100,
    nutrients: { calories: 100, protein: 4, carbs: 20, fat: 2, fiber: 3 },
    micros: {},
  };

  beforeEach(() => {
    saveMeal.mockReset();
    saveMeal.mockResolvedValue(savedMeal);
    jest.mocked(resolveMeals).mockReset();
    jest.mocked(resolveMeals).mockResolvedValue(new Map());
  });

  it('saves a new meal as a favourite when the switch is turned on', async () => {
    const onClose = jest.fn();
    render(
      <CreateMealModal visible onClose={onClose} initialFoods={[{ food: oatsFood, amount: 50 }]} />
    );
    await act(async () => {});

    fireEvent.change(screen.getByLabelText(mealNameLabel), { target: { value: 'Porridge' } });
    fireEvent.click(favoriteSwitch());
    await act(async () => {
      fireEvent.click(screen.getByText('food.createMeal.saveMeal'));
    });

    expect(saveMeal).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ name: 'Porridge', isFavorite: true }),
      expect.anything(),
      expect.anything()
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps an existing favourite meal a favourite on edit, and turns it off when asked', async () => {
    const favoriteMeal = { ...savedMeal, isFavorite: true } as unknown as Meal;
    jest
      .mocked(resolveMeals)
      .mockResolvedValue(
        new Map([[favoriteMeal.id, { foods: [oatsRow], subrecipes: [] }]]) as never
      );

    await act(async () => {
      render(<CreateMealModal visible meal={favoriteMeal} onClose={jest.fn()} />);
    });
    await act(async () => {
      fireEvent.click(screen.getByText('food.createMeal.saveMeal'));
    });
    expect(saveMeal).toHaveBeenLastCalledWith(
      favoriteMeal.id,
      expect.objectContaining({ isFavorite: true }),
      expect.anything(),
      expect.anything()
    );
  });

  it('turns an existing favourite meal off when its switch is switched off', async () => {
    const favoriteMeal = { ...savedMeal, isFavorite: true } as unknown as Meal;
    jest
      .mocked(resolveMeals)
      .mockResolvedValue(
        new Map([[favoriteMeal.id, { foods: [oatsRow], subrecipes: [] }]]) as never
      );

    await act(async () => {
      render(<CreateMealModal visible meal={favoriteMeal} onClose={jest.fn()} />);
    });
    fireEvent.click(favoriteSwitch());
    await act(async () => {
      fireEvent.click(screen.getByText('food.createMeal.saveMeal'));
    });

    expect(saveMeal).toHaveBeenLastCalledWith(
      favoriteMeal.id,
      expect.objectContaining({ isFavorite: false }),
      expect.anything(),
      expect.anything()
    );
  });

  it('hides the favourite switch for an archived meal', async () => {
    const archivedMeal = { ...savedMeal, isArchived: true } as unknown as Meal;
    await act(async () => {
      render(<CreateMealModal visible meal={archivedMeal} onClose={jest.fn()} />);
    });

    expect(screen.queryByRole('switch', { name: FAVORITE_LABEL })).toBeNull();
  });

  it('shows the favourite switch under Save to My meals and passes it when tracking', async () => {
    render(
      <CreateMealModal
        visible
        mode="quickTrack"
        logDate={new Date(2026, 11, 7)}
        onClose={jest.fn()}
        initialFoods={[{ food: oatsFood, amount: 50 }]}
      />
    );
    await act(async () => {});

    expect(screen.queryByRole('switch', { name: FAVORITE_LABEL })).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole('switch', { name: 'food.quickTrackMeal.saveToMyMeals' }));
    });
    fireEvent.change(screen.getByLabelText(quickTrackNameLabel), {
      target: { value: 'Porridge' },
    });
    fireEvent.click(favoriteSwitch());
    await act(async () => {
      fireEvent.click(screen.getByText('food.quickTrackMeal.trackMeal'));
    });

    expect(saveMeal).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ name: 'Porridge', isFavorite: true }),
      expect.anything(),
      expect.anything()
    );
  });
});

describe('CreateMealModal names you use', () => {
  beforeEach(() => {
    mockUseFoodAliases.mockReset();
    mockUseFoodAliases.mockReturnValue(aliasList);
  });

  it('shows the names row for an existing meal and opens the sheet for it', async () => {
    await act(async () => {
      render(<CreateMealModal visible meal={savedMeal} onClose={jest.fn()} />);
    });

    fireEvent.click(screen.getByText('names-row:2'));
    expect(screen.getByTestId('names-sheet').textContent).toContain('{"mealId":"meal-1"}');

    fireEvent.click(screen.getByText('names-close'));
    expect(screen.queryByTestId('names-sheet')).toBeNull();
  });

  it('shows no names row and loads no aliases for a new meal', async () => {
    await act(async () => {
      render(<CreateMealModal visible onClose={jest.fn()} />);
    });

    expect(screen.queryByText(/^names-row:/)).toBeNull();
    expect(mockUseFoodAliases).not.toHaveBeenCalled();
  });

  it('still shows the names row for an archived meal', async () => {
    const archivedMeal = { ...savedMeal, isArchived: true } as unknown as Meal;
    await act(async () => {
      render(<CreateMealModal visible meal={archivedMeal} onClose={jest.fn()} />);
    });

    expect(screen.getByText('names-row:2')).toBeTruthy();
  });

  it('shows no names row in quick-track mode', async () => {
    await act(async () => {
      render(
        <CreateMealModal
          visible
          mode="quickTrack"
          meal={savedMeal}
          logDate={new Date(2026, 11, 7)}
          onClose={jest.fn()}
        />
      );
    });

    expect(screen.queryByText(/^names-row:/)).toBeNull();
    expect(mockUseFoodAliases).not.toHaveBeenCalled();
  });
});

describe('CreateMealModal quick track diary fields and time', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 9, 30, 30) });
    saveMeal.mockReset();
    logFoods.mockReset();
    logFoods.mockResolvedValue([]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders amount, meal type, date, and time in canonical order', async () => {
    render(
      <CreateMealModal
        visible
        mode="quickTrack"
        logDate={new Date(2026, 11, 7)}
        onClose={jest.fn()}
        initialFoods={[{ food: oatsFood, amount: 50 }]}
      />
    );
    await act(async () => {});

    const text = document.body.textContent ?? '';
    const amountPos = text.indexOf('food.foodDetails.servingSize');
    const mealTypePos = text.indexOf('food.quickTrackMeal.mealType');
    const datePos = text.indexOf('food.quickTrackMeal.date');
    const timePos = text.indexOf('food.foodDetails.time');

    expect(amountPos).toBeGreaterThanOrEqual(0);
    expect(mealTypePos).toBeGreaterThan(amountPos);
    expect(datePos).toBeGreaterThan(mealTypePos);
    expect(timePos).toBeGreaterThan(datePos);
  });

  it('passes combined date and selected time to NutritionService.logFoods', async () => {
    const onClose = jest.fn();
    render(
      <CreateMealModal
        visible
        mode="quickTrack"
        logDate={new Date(2026, 11, 7)}
        onClose={onClose}
        initialFoods={[{ food: oatsFood, amount: 50 }]}
      />
    );
    await act(async () => {});

    fireEvent.click(screen.getByText('timePicker.now'));
    fireEvent.click(screen.getByText('pick-14-45'));

    await act(async () => {
      fireEvent.click(screen.getByText('food.quickTrackMeal.trackMeal'));
    });

    expect(logFoods).toHaveBeenCalledTimes(1);
    expect(logFoods).toHaveBeenCalledWith([
      expect.objectContaining({
        foodId: 'food-oats',
        date: new Date(2026, 11, 7, 14, 45, 0),
      }),
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it('persists and restores loggedTimeMs in the quickMeal draft', async () => {
    const first = render(
      <CreateMealModal
        visible
        mode="quickTrack"
        logDate={new Date(2026, 11, 7)}
        onClose={jest.fn()}
      />
    );
    await act(async () => {});

    fireEvent.click(screen.getByText('timePicker.now'));
    fireEvent.click(screen.getByText('pick-14-45'));
    first.unmount();

    const saved = mockDrafts.get('quickMeal') as { loggedTimeMs?: number } | undefined;
    expect(saved?.loggedTimeMs).toBe(new Date(2026, 0, 1, 14, 45, 0).getTime());

    const restoredTimeMs = new Date(2026, 5, 10, 9, 15, 0).getTime();
    mockDrafts.set('quickMeal', {
      mealName: '',
      mealDescription: '',
      nutritionBasis: 'per_recipe',
      recipeServingsCount: 1,
      defaultPortionName: '',
      servingGrams: 100,
      saveToMyMeals: false,
      isFavorite: false,
      amount: 50,
      loggedTimeMs: restoredTimeMs,
      ingredients: [
        {
          kind: 'food',
          localId: 'food-oats-1',
          foodId: 'food-oats',
          name: 'Oats',
          amount: 50,
          referenceGrams: 50,
          isPerServing: false,
          calories: 50,
          protein: 2,
          carbs: 10,
          fat: 1,
          fiber: 1.5,
        },
      ],
    });

    render(
      <CreateMealModal
        visible
        mode="quickTrack"
        logDate={new Date(2026, 11, 7)}
        onClose={jest.fn()}
      />
    );
    await act(async () => {});

    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.resume'));
    });
    await act(async () => {
      fireEvent.click(screen.getByText('food.quickTrackMeal.trackMeal'));
    });

    expect(logFoods).toHaveBeenCalledWith([
      expect.objectContaining({
        foodId: 'food-oats',
        date: new Date(2026, 11, 7, 9, 15, 0),
      }),
    ]);
  });
});
