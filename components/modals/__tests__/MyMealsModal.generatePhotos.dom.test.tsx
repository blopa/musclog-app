import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import MyMealsModal from '@/components/modals/MyMealsModal';

const mockUseMeals = jest.fn();
const mockRefresh = jest.fn(() => Promise.resolve());
const mockArchiveMeal = jest.fn((_id: string) => Promise.resolve());
const mockUnarchiveMeal = jest.fn((_id: string) => Promise.resolve());
const mockShowSnackbar = jest.fn();
const mockEstimateFromPhotos = jest.fn();
const mockTrackMeal = jest.fn();
const mockCreateMeal = jest.fn();

jest.mock('lucide-react-native', () => {
  const icon = () => null;
  return new Proxy(
    { __esModule: true },
    {
      get: (_target, prop) => (prop === '__esModule' ? true : icon),
    }
  );
});

const mockT = (key: string) => key;
const mockFormatRoundedDecimal = (v: number) => String(v);

jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => jest.requireActual('date-fns/locale').enUS,
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: mockT, i18n: { language: 'en-US' } }),
}));

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').darkTheme,
}));

jest.mock('@/hooks/useMeals', () => ({
  useMeals: (...args: unknown[]) => mockUseMeals(...args),
}));

jest.mock('@/database/services/MealService', () => ({
  MealService: {
    archiveMeal: (id: string) => mockArchiveMeal(id),
    unarchiveMeal: (id: string) => mockUnarchiveMeal(id),
    deleteMeal: jest.fn(() => Promise.resolve()),
    getMealWithFoods: jest.fn(),
    createMealFromFoods: (...args: unknown[]) => mockCreateMeal(...args),
  },
}));

jest.mock('@/database/services/FoodService', () => ({ FoodService: {} }));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { normalizeAiMealIngredients: async (items: unknown[]) => items },
}));
jest.mock('@/database/services/mealResolution', () => ({
  resolveMeals: jest.fn(async () => new Map()),
  withMealTotals: jest.fn(
    async (meals: { id: string; name?: string; description?: string; imageUrl?: string }[]) =>
      meals.map((meal) => ({
        meal,
        totals: { calories: 400, protein: 30, carbs: 40, fat: 12, fiber: 4 },
      }))
  ),
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('@/database/models/Meal', () => ({ __esModule: true, default: class {} }));
jest.mock('@/utils/coachAI', () => ({ reportAiError: jest.fn() }));

jest.mock('@/utils/snackbarService', () => ({
  showSnackbar: (...args: unknown[]) => mockShowSnackbar(...args),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/inBackground', () => ({ inBackground: jest.fn() }));

jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/context/ConfettiInteractionsContext', () => ({
  ConfettiActivity: {
    FIRST_MEAL_CREATED: 'FIRST_MEAL_CREATED',
    FIRST_NUTRITION_LOG: 'FIRST_NUTRITION_LOG',
  },
}));
jest.mock('@/hooks/useConfettiTrigger', () => ({
  useConfettiTrigger: () => ({ triggerConfetti: jest.fn(), showConfetti: false }),
}));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({ formatMass: (g: number) => `${g}g` }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: mockFormatRoundedDecimal }),
}));
jest.mock('@/hooks/useKeepScreenAwake', () => ({ useKeepScreenAwake: jest.fn() }));
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => ({ shareText: jest.fn() }),
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  NestedModalScope: ({ children }: { children: ReactNode }) => <>{children}</>,
  useCloseAfterNestedModals: (onClose: () => void) => ({ closeAfterNested: onClose }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ isAiConfigured: true, isAiMealPhotoEnabled: true }),
}));
jest.mock('@/hooks/useShareLink', () => ({
  useShareLink: () => ({ shareLinkLines: jest.fn(async () => []) }),
}));
jest.mock('@/components/CameraView', () => ({ useHasCamera: () => false }));
jest.mock('@/services/AiService', () => ({
  __esModule: true,
  default: { getAiConfig: async () => ({ provider: 'gemini' }) },
}));
jest.mock('@/utils/coachMealEstimate', () => ({
  estimateNutritionFromPhoto: (...args: unknown[]) => mockEstimateFromPhotos(...args),
  trackMeal: (...args: unknown[]) => mockTrackMeal(...args),
}));
jest.mock('@/utils/file', () => ({
  readFileAsStringAsync: async (uri: string) => `base64:${uri}`,
  copyImageToDocumentDirectory: async (uri: string) => `saved:${uri}`,
  deleteFoodImage: jest.fn(),
}));
jest.mock('@/components/nutrition/MealPhotoAttachments', () => ({
  MealPhotoAttachments: ({
    photos,
    onAdd,
    onRemove,
  }: {
    photos: string[];
    onAdd: (uri: string, limit: number) => void;
    onRemove: (index: number) => void;
  }) => (
    <>
      <button type="button" onClick={() => onAdd(`photo-${photos.length + 1}`, 5)}>
        {`add-photo:${photos.length}`}
      </button>
      <button type="button" onClick={() => onRemove(0)}>
        remove-photo
      </button>
    </>
  ),
}));

jest.mock('@/components/FilterTabs', () => ({
  FilterTabs: ({
    tabs,
    activeTab,
    onTabChange,
  }: {
    tabs: { id: string; label: string }[];
    activeTab: string;
    onTabChange: (id: string) => void;
  }) => (
    <div>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          onClick={() => onTabChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  ),
}));

jest.mock('@/components/cards/MealItemCard', () => ({
  MealItemCard: ({ title, onMenuPress }: { title: string; onMenuPress: () => void }) => (
    <div>
      <span>{title}</span>
      <button type="button" onClick={onMenuPress}>
        {`menu:${title}`}
      </button>
    </div>
  ),
}));

jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    title,
    items,
  }: {
    visible: boolean;
    title: string;
    items?: { title: string; description?: string; onPress: () => void }[];
  }) =>
    visible ? (
      <div role="dialog" aria-label={title}>
        {items?.map((item) => (
          <button key={item.title} type="button" onClick={item.onPress}>
            <span>{item.title}</span>
            {item.description ? <span>{item.description}</span> : null}
          </button>
        ))}
      </div>
    ) : null,
}));

jest.mock('@/components/theme/EmptyStateCard', () => ({
  EmptyStateCard: ({ title, description }: { title: string; description: string }) => (
    <div>
      <span>{title}</span>
      <span>{description}</span>
    </div>
  ),
}));
jest.mock('@/components/theme/HeaderCreateButton', () => ({
  HeaderCreateButton: ({ onPress }: { onPress: () => void }) => (
    <button type="button" onClick={onPress}>
      new-meal
    </button>
  ),
}));
jest.mock('@/components/theme/ListAddButton', () => ({ ListAddButton: () => null }));
jest.mock('@/components/theme/TextInput', () => ({
  TextInput: ({
    value,
    onChangeText,
    placeholder,
  }: {
    value: string;
    onChangeText: (text: string) => void;
    placeholder?: string;
  }) => (
    <input
      aria-label={placeholder ?? 'search'}
      value={value}
      onChange={(event) => onChangeText(event.target.value)}
    />
  ),
}));

jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    headerRight,
    children,
  }: {
    visible: boolean;
    headerRight: ReactNode;
    children: ReactNode;
  }) =>
    visible ? (
      <div>
        {headerRight}
        {children}
      </div>
    ) : null,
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
  keepDraftPhoto: (_folder: string, uri: string) => uri,
  toStoredImage: (uri?: string) => uri || undefined,
  fromStoredImage: (uri?: string) => uri,
}));
jest.mock('@/components/modals/AddMealModal', () => ({
  AddMealModal: ({ onGenerateMealAI }: { onGenerateMealAI: () => void }) => (
    <button type="button" onClick={onGenerateMealAI}>
      generate
    </button>
  ),
}));
jest.mock('@/components/modals/AINutritionTrackingContextModal', () => ({
  AINutritionTrackingContextModal: ({
    attachments,
    notice,
    onApply,
    onChange,
    value,
    requirement,
  }: {
    onChange: (value: { description: string; tags: string[] }) => void;
    value: { description: string; tags: string[] };
    requirement?: string;
    attachments: ReactNode;
    notice: ReactNode;
    onApply: (context: { description: string; tags: string[] }) => void;
  }) => (
    <div>
      {notice}
      {attachments}
      <input
        aria-label="description"
        value={value.description}
        onChange={(event) => onChange({ ...value, description: event.target.value })}
      />
      {requirement ? <span>{requirement}</span> : null}
      <button type="button" disabled={Boolean(requirement)} onClick={() => onApply(value)}>
        apply
      </button>
    </div>
  ),
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('@/components/modals/GeneratedMealModal', () => ({
  GeneratedMealModal: ({
    session,
    onSave,
    onCancel,
    onRegenerate,
  }: {
    session: { steps: unknown; review: { name: string; ingredients: unknown[] } | null };
    onSave: (ingredients: unknown[]) => void;
    onCancel: () => void;
    onRegenerate: () => void;
  }) => (
    <div>
      {session.steps || !session.review ? (
        <span>generating</span>
      ) : (
        <>
          <span>{`review:${session.review.name}`}</span>
          <button type="button" onClick={() => onSave(session.review?.ingredients ?? [])}>
            save
          </button>
          <button type="button" onClick={onRegenerate}>
            regenerate
          </button>
        </>
      )}
      <button type="button" onClick={onCancel}>
        cancel
      </button>
    </div>
  ),
}));
jest.mock('@/components/modals/CreateMealModal', () => ({ CreateMealModal: () => null }));
jest.mock('@/components/modals/DynamicMealCreatorModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: () => null,
}));
jest.mock('@/components/modals/OpticalReceiveModal', () => ({ OpticalReceiveModal: () => null }));
jest.mock('@/components/modals/ShareOpticalSendModal', () => ({
  ShareOpticalSendModal: () => null,
}));

const MEALS = [{ id: 'meal-1', name: 'Chicken Bowl', description: '' }];

const generateFromPhoto = async () => {
  await openGenerator();
  fireEvent.click(screen.getByText('add-photo:0'));
  fireEvent.click(screen.getByText('apply'));
  await screen.findByText('review:Chicken and rice');
};

const openGenerator = async () => {
  render(<MyMealsModal visible onClose={jest.fn()} />);
  fireEvent.click(await screen.findByText('new-meal'));
  fireEvent.click(screen.getByText('generate'));

  return screen.findByText('apply');
};

describe('MyMealsModal AI meal generation with photos', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDrafts.clear();
    mockUseMeals.mockReturnValue({
      meals: MEALS,
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadMore: jest.fn(),
      refresh: mockRefresh,
    });
    mockEstimateFromPhotos.mockResolvedValue({
      meals: [{ mealName: 'Chicken and rice', ingredients: [{ foodId: 'f1', grams: 150 }] }],
    });
  });

  it('estimates from every attached photo and saves nothing until Save', async () => {
    await openGenerator();
    fireEvent.click(screen.getByText('add-photo:0'));
    fireEvent.click(screen.getByText('add-photo:1'));
    fireEvent.click(screen.getByText('apply'));

    await screen.findByText('review:Chicken and rice');
    expect(mockEstimateFromPhotos.mock.calls[0][1]).toEqual(['base64:photo-1', 'base64:photo-2']);
    expect(mockTrackMeal).not.toHaveBeenCalled();
    expect(mockCreateMeal).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('save'));

    await waitFor(() =>
      expect(mockCreateMeal).toHaveBeenCalledWith(
        'Chicken and rice',
        [{ foodId: 'f1', amount: 150 }],
        '',
        true,
        undefined,
        { imageUrl: 'saved:photo-1' }
      )
    );
    await waitFor(() => expect(screen.queryByText('save')).toBeNull());
  });

  it('discards the result on Cancel and writes nothing', async () => {
    await generateFromPhoto();
    fireEvent.click(screen.getByText('cancel'));

    expect(screen.queryByText('review:Chicken and rice')).toBeNull();
    expect(mockCreateMeal).not.toHaveBeenCalled();
  });

  it('asks again with the same request on Regenerate', async () => {
    await generateFromPhoto();
    mockEstimateFromPhotos.mockResolvedValue({
      meals: [{ mealName: 'Rice bowl', ingredients: [{ foodId: 'f2', grams: 200 }] }],
    });
    fireEvent.click(screen.getByText('regenerate'));

    await screen.findByText('review:Rice bowl');
    expect(mockEstimateFromPhotos.mock.calls[1][1]).toEqual('base64:photo-1');
    expect(mockCreateMeal).not.toHaveBeenCalled();
  });

  it('keeps the previous result when regenerating fails', async () => {
    await generateFromPhoto();
    mockEstimateFromPhotos.mockResolvedValue(null);
    fireEvent.click(screen.getByText('regenerate'));

    await waitFor(() => expect(mockEstimateFromPhotos).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('review:Chicken and rice')).toBeTruthy();
  });

  it('aborts the request on Cancel while generating and brings the sheet back', async () => {
    mockEstimateFromPhotos.mockReturnValue(new Promise(() => {}));
    await openGenerator();
    fireEvent.click(screen.getByText('add-photo:0'));
    fireEvent.click(screen.getByText('apply'));

    await waitFor(() => expect(mockEstimateFromPhotos).toHaveBeenCalled());
    fireEvent.click(screen.getByText('cancel'));

    expect(mockEstimateFromPhotos.mock.calls[0][0].signal.aborted).toBe(true);
    expect(await screen.findByText('add-photo:1')).toBeTruthy();
  });

  it('brings the sheet back with its photos when the estimate fails', async () => {
    mockEstimateFromPhotos.mockResolvedValue(null);
    await openGenerator();
    fireEvent.click(screen.getByText('add-photo:0'));
    fireEvent.click(screen.getByText('apply'));

    expect(await screen.findByText('add-photo:1')).toBeTruthy();
    expect(mockCreateMeal).not.toHaveBeenCalled();
  });

  it('keeps the attached photos for the next visit', async () => {
    const first = render(<MyMealsModal visible onClose={jest.fn()} />);
    fireEvent.click(await screen.findByText('new-meal'));
    fireEvent.click(screen.getByText('generate'));
    fireEvent.click(await screen.findByText('add-photo:0'));
    first.unmount();

    await openGenerator();

    fireEvent.click(await screen.findByText('common.draft.resume'));
    expect(await screen.findByText('add-photo:1')).toBeTruthy();
    fireEvent.click(screen.getByText('common.draft.startOver'));
    expect(await screen.findByText('add-photo:0')).toBeTruthy();
    await waitFor(() => expect(mockDrafts.has('generatedMeal')).toBe(false));
  });

  it('forgets the photos once the meal is saved', async () => {
    await generateFromPhoto();
    fireEvent.click(screen.getByText('save'));

    await waitFor(() => expect(mockCreateMeal).toHaveBeenCalled());
    await waitFor(() => expect(mockDrafts.has('generatedMeal')).toBe(false));
  });

  it('works from the text alone without photos', async () => {
    mockTrackMeal.mockResolvedValue(null);
    await openGenerator();
    fireEvent.change(screen.getByLabelText('description'), {
      target: { value: 'chicken and rice' },
    });
    fireEvent.click(screen.getByText('apply'));

    await waitFor(() => expect(mockTrackMeal).toHaveBeenCalled());
    expect(mockEstimateFromPhotos).not.toHaveBeenCalled();
  });

  it('asks for a description or a photo before generating', async () => {
    await openGenerator();
    const description = screen.getByLabelText('description');
    const apply = screen.getByText('apply') as HTMLButtonElement;

    fireEvent.change(description, { target: { value: '  too short   ' } });
    expect(apply.disabled).toBe(true);
    expect(screen.getByText('meals.generateAI.requirementWithPhotos')).toBeTruthy();

    fireEvent.change(description, { target: { value: 'ten chars!' } });
    expect(apply.disabled).toBe(false);

    fireEvent.change(description, { target: { value: '' } });
    fireEvent.click(screen.getByText('add-photo:0'));
    expect(apply.disabled).toBe(false);

    fireEvent.click(screen.getByText('remove-photo'));
    expect(apply.disabled).toBe(true);
  });
});

jest.mock('@/components/modals/MealPrepModal', () => ({ MealPrepModal: () => null }));
jest.mock('@/components/nutrition/mealPrep/MealPlanningEntry', () => ({
  MealPlanningEntry: () => null,
}));
