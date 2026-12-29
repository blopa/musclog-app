import { render } from '@testing-library/react';

import { FoodDiarySkeleton } from '@/components/nutrition/FoodDiarySkeleton';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));

const mockCalls: Array<[string, Record<string, unknown>]> = [];

jest.mock('@/components/cards/DailySummaryCard/DailySummaryCardSkeleton', () => ({
  DailySummaryCardSkeleton: (props: Record<string, unknown>) => {
    mockCalls.push(['DailySummaryCardSkeleton', props]);
    return <div data-testid="DailySummaryCardSkeleton" />;
  },
}));
jest.mock('@/components/cards/FoodItemCard', () => ({
  FoodItemCard: (props: Record<string, unknown>) => {
    mockCalls.push(['FoodItemCard', props]);
    return <div data-testid="FoodItemCard" />;
  },
}));
jest.mock('@/components/MealSection', () => ({
  MealSectionHeader: (props: Record<string, unknown>) => {
    mockCalls.push(['MealSectionHeader', props]);
    return <div data-testid="MealSectionHeader" />;
  },
}));
jest.mock('platework/src/components/ListAddButton', () => ({
  ListAddButton: (props: Record<string, unknown>) => {
    mockCalls.push(['ListAddButton', props]);
    return <div data-testid="ListAddButton" />;
  },
}));
jest.mock('platework/src/components/SkeletonControl', () => ({
  SkeletonControl: (props: { sizedBy?: unknown; children?: unknown }) => {
    mockCalls.push(['SkeletonControl', props as Record<string, unknown>]);
    return (
      <div data-testid="SkeletonControl">
        {props.sizedBy as never}
        {props.children as never}
      </div>
    );
  },
}));
jest.mock('platework/src/components/SkeletonLoader', () => ({
  SkeletonLoader: (props: Record<string, unknown>) => {
    mockCalls.push(['SkeletonLoader', props]);
    return <div data-testid="SkeletonLoader" />;
  },
}));
jest.mock('@/components/WeeklyReviewCard', () => ({
  WeeklyReviewCard: (props: Record<string, unknown>) => {
    mockCalls.push(['WeeklyReviewCard', props]);
    return <div data-testid="WeeklyReviewCard" />;
  },
}));
jest.mock('@/components/nutrition/FoodQuickActions', () => ({
  FoodQuickActions: (props: Record<string, unknown>) => {
    mockCalls.push(['FoodQuickActions', props]);
    return <div data-testid="FoodQuickActions" />;
  },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const lastProps = (name: string) => {
  const entries = mockCalls.filter(([callName]) => callName === name);
  return entries.length > 0 ? entries[entries.length - 1][1] : undefined;
};

const countOf = (name: string) => mockCalls.filter(([callName]) => callName === name).length;

const baseProps = {
  nutritionDisplay: 'kcal',
  compact: false,
  grouping: 'categories' as const,
  showReviewCard: false,
  quickActions: {
    selectedActions: ['scan', 'search', 'myMeals'] as const,
    handlers: {},
    onMoreOptions: jest.fn(),
  },
};

describe('FoodDiarySkeleton', () => {
  beforeEach(() => {
    mockCalls.length = 0;
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
  });

  it('draws the review card placeholder only when showReviewCard is true', () => {
    const { queryByTestId, unmount } = render(<FoodDiarySkeleton {...baseProps} />);
    expect(queryByTestId('WeeklyReviewCard')).toBeNull();
    unmount();

    const { getByTestId } = render(<FoodDiarySkeleton {...baseProps} showReviewCard />);
    expect(getByTestId('WeeklyReviewCard')).toBeTruthy();
  });

  it('passes onScanBarcode through to FoodQuickActions with isLoading set', () => {
    const onScanBarcode = jest.fn();
    render(
      <FoodDiarySkeleton
        {...baseProps}
        quickActions={{ ...baseProps.quickActions, handlers: { scan: onScanBarcode } }}
      />
    );

    expect(lastProps('FoodQuickActions')).toMatchObject({ isLoading: true });
    expect((lastProps('FoodQuickActions')?.handlers as Record<string, unknown>)?.scan).toBe(
      onScanBarcode
    );
  });

  it('leaves onScanBarcode undefined when no camera handler is given', () => {
    render(<FoodDiarySkeleton {...baseProps} />);

    expect(lastProps('FoodQuickActions')).toMatchObject({ isLoading: true });
    expect(
      (lastProps('FoodQuickActions')?.handlers as Record<string, unknown>)?.scan
    ).toBeUndefined();
  });

  it('draws the add-food placeholder under each section only for categories and not compact', () => {
    const { getAllByTestId } = render(<FoodDiarySkeleton {...baseProps} />);

    expect(getAllByTestId('ListAddButton')).toHaveLength(2);
  });

  it('draws no add-food placeholder when compact', () => {
    const { queryByTestId } = render(<FoodDiarySkeleton {...baseProps} compact />);

    expect(queryByTestId('ListAddButton')).toBeNull();
  });

  it('draws no add-food placeholder when grouped by time', () => {
    const { queryByTestId } = render(<FoodDiarySkeleton {...baseProps} grouping="time" />);

    expect(queryByTestId('ListAddButton')).toBeNull();
  });

  it('gives compact rows the compact variant and a compact section header', () => {
    render(<FoodDiarySkeleton {...baseProps} compact />);

    expect(countOf('FoodItemCard')).toBe(2);
    expect(lastProps('FoodItemCard')).toMatchObject({ variant: 'compact', isLoading: true });
    expect(lastProps('MealSectionHeader')).toMatchObject({ compact: true, isLoading: true });
  });

  it('gives the default rows the default variant when not compact', () => {
    render(<FoodDiarySkeleton {...baseProps} />);

    expect(lastProps('FoodItemCard')).toMatchObject({ variant: 'default' });
    expect(lastProps('MealSectionHeader')).toMatchObject({ compact: false });
  });
});
