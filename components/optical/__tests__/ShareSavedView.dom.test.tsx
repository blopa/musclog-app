import { render, screen } from '@testing-library/react';

import { ShareSavedView } from '@/components/optical/ShareSavedView';
import type { MusclogShareEnvelope } from '@/utils/share/shareEnvelope';

const mockLoggyPose = jest.fn();
const mockFoodInfoCard = jest.fn();
const mockReviewMealFromShare = jest.fn();

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('@/components/LoggyPose', () => ({
  LoggyPose: (props: unknown) => {
    mockLoggyPose(props);
    return null;
  },
}));
jest.mock('@/components/cards/FoodInfoCard', () => ({
  FoodInfoCard: (props: unknown) => {
    mockFoodInfoCard(props);
    return null;
  },
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/utils/calendarDate', () => ({
  parseLocalCalendarDate: (dayKey: string) => dayKey,
  formatLocalCalendarDayNumericIntl: (dayKey: string) => `day:${dayKey}`,
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({ formatMass: (grams: number) => `${grams} g` }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number) => String(value),
  }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ intuitiveEatingMode: false }) }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => ({ skin: {} }) }));
jest.mock('platework/src/theme/skin', () => ({ isPlated: () => false }));
jest.mock('@/utils/share/mealShareReview', () => ({
  reviewMealFromShare: (...args: unknown[]) => mockReviewMealFromShare(...args),
}));

const sentence = { title: 'Saved title', where: 'Saved in place', detail: undefined };

function foodEnvelope(brand = ''): MusclogShareEnvelope {
  return {
    kind: 'food',
    summary: {
      name: 'Rice',
      brand,
      nutritionBasis: 'per_100g',
      nutrients: { calories: 130, protein: 3, carbs: 28, fat: 0, fiber: 0 },
    },
  } as unknown as MusclogShareEnvelope;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockReviewMealFromShare.mockReturnValue({
    name: 'Lunch bowl',
    rows: [{ grams: 150 }, { grams: 200 }],
    totals: { calories: 500, protein: 40, carbs: 60, fat: 10 },
  });
});

describe('ShareSavedView', () => {
  it('renders the title and where line for a saved food', () => {
    render(<ShareSavedView envelope={foodEnvelope()} sentence={sentence} />);

    expect(screen.getByText('Saved title')).toBeTruthy();
    expect(screen.getByText('Saved in place')).toBeTruthy();
  });

  it('renders the detail line only when one is given', () => {
    const { unmount } = render(
      <ShareSavedView envelope={foodEnvelope()} sentence={{ ...sentence, detail: 'Two reused' }} />
    );

    expect(screen.getByText('Two reused')).toBeTruthy();
    unmount();

    render(<ShareSavedView envelope={foodEnvelope()} sentence={sentence} />);
    expect(screen.queryByText('Two reused')).toBeNull();
  });

  it.each([
    ['food', 'eating'],
    ['meal', 'eating'],
    ['nutritionDay', 'nutrition'],
    ['workoutPlan', 'lifting'],
  ])('gives a %s share the %s pose', (kind, pose) => {
    const envelope = (kind === 'food'
      ? foodEnvelope()
      : kind === 'meal'
        ? { kind, summary: { name: 'Lunch bowl' } }
        : kind === 'nutritionDay'
          ? {
              kind,
              summary: {
                dayKey: '2026-12-20',
                entries: [{}],
                totals: { calories: 1, protein: 0, carbs: 0, fat: 0 },
              },
            }
          : { kind, summary: { name: 'Plan', workouts: [] } }) as unknown as MusclogShareEnvelope;
    render(<ShareSavedView envelope={envelope} sentence={sentence} />);

    expect(mockLoggyPose).toHaveBeenCalledWith(expect.objectContaining({ pose }));
  });

  it('shows the food name, brand category and calories of a saved food', () => {
    render(<ShareSavedView envelope={foodEnvelope('Acme')} sentence={sentence} />);

    expect(mockFoodInfoCard).toHaveBeenCalledWith(
      expect.objectContaining({
        food: expect.objectContaining({
          name: 'Rice',
          calories: 130,
          category: expect.stringContaining('Acme'),
        }),
      })
    );
  });

  it('shows the meal name, its total and its food count for a saved meal', () => {
    const envelope = {
      kind: 'meal',
      summary: { name: 'Lunch bowl' },
    } as unknown as MusclogShareEnvelope;
    render(<ShareSavedView envelope={envelope} sentence={sentence} />);

    expect(mockFoodInfoCard).toHaveBeenCalledWith(
      expect.objectContaining({
        food: expect.objectContaining({
          name: 'Lunch bowl',
          calories: 500,
          protein: 40,
          category: expect.stringContaining('meals.generateAI.foodCount'),
        }),
      })
    );
  });

  it('shows the day as the name and its entry count as the category for a saved day', () => {
    const envelope = {
      kind: 'nutritionDay',
      summary: {
        dayKey: '2026-12-20',
        entries: [{}, {}, {}],
        totals: { calories: 1800, protein: 120, carbs: 200, fat: 60 },
      },
    } as unknown as MusclogShareEnvelope;
    render(<ShareSavedView envelope={envelope} sentence={sentence} />);

    const food = mockFoodInfoCard.mock.calls[0][0].food;
    expect(food.calories).toBe(1800);
    expect(food.name).toBe('day:2026-12-20');
    expect(food.category).toContain('opticalTransfer.share.dayEntryCount');
    expect(food.category).toContain('"count":3');
  });

  it('lists each workout with its exercise count', () => {
    const envelope = {
      kind: 'workoutPlan',
      summary: {
        name: 'Push Pull Legs',
        workouts: [
          { name: 'Push', exerciseCount: 4 },
          { name: 'Pull', exerciseCount: 5 },
        ],
      },
    } as unknown as MusclogShareEnvelope;
    render(<ShareSavedView envelope={envelope} sentence={sentence} />);

    expect(screen.getByText('Push Pull Legs')).toBeTruthy();
    expect(screen.getByText('Push')).toBeTruthy();
    expect(screen.getByText('Pull')).toBeTruthy();
    expect(screen.getByText(/workouts\.exerciseCountLabel.*"count":4/)).toBeTruthy();
    expect(screen.getByText(/workouts\.exerciseCountLabel.*"count":5/)).toBeTruthy();
  });

  it('does not repeat the name of a single workout that carries the summary name', () => {
    const envelope = {
      kind: 'workout',
      summary: { name: 'Push', workouts: [{ name: 'Push', exerciseCount: 4 }] },
    } as unknown as MusclogShareEnvelope;
    render(<ShareSavedView envelope={envelope} sentence={sentence} />);

    expect(screen.getAllByText('Push')).toHaveLength(1);
    expect(screen.getByText(/workouts\.exerciseCountLabel.*"count":4/)).toBeTruthy();
  });
});
