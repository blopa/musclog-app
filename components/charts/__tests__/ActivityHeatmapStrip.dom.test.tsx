/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { Dumbbell, Utensils } from 'lucide-react-native';

import {
  ActivityHeatmapStrip,
  type ActivityStripRow,
} from '@/components/charts/ActivityHeatmapStrip';
import { ChartTooltipProvider } from '@/context/ChartTooltipContext';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));

const endDate = new Date(2026, 11, 17, 12);

function rows(withTrailing: boolean): ActivityStripRow[] {
  return [
    {
      key: 'workouts',
      label: 'Workouts',
      icon: Dumbbell,
      days: [],
      describeValue: () => 'No workouts',
      trailing: withTrailing ? { text: '4/7', accessibilityLabel: '4 of 7 days' } : undefined,
    },
    {
      key: 'nutrition',
      label: 'Nutrition',
      icon: Utensils,
      days: [{ date: '2026-12-17', value: 3 }],
      describeValue: (n) => `${n} meals`,
    },
  ];
}

function renderStrip(
  props: Partial<React.ComponentProps<typeof ActivityHeatmapStrip>> & { trailing?: boolean } = {}
) {
  const { trailing = false, ...rest } = props;
  jest.mocked(useTheme).mockReturnValue(resolveTheme('kinetic-scope', { isPlated: false }));

  return render(
    <ChartTooltipProvider>
      <ActivityHeatmapStrip
        dayCount={30}
        endDate={endDate}
        title="Last 30 days"
        rows={rows(trailing)}
        {...rest}
      />
    </ChartTooltipProvider>
  );
}

describe('ActivityHeatmapStrip trailing', () => {
  it('renders the trailing text with its accessible label on that row only', () => {
    renderStrip({ trailing: true });

    expect(screen.getByText('4/7')).toBeTruthy();
    expect(screen.getByLabelText('4 of 7 days')).toBeTruthy();
    expect(screen.getAllByText(/\d\/\d/)).toHaveLength(1);
  });

  it('renders nothing extra without trailing', () => {
    renderStrip();

    expect(screen.queryByText('4/7')).toBeNull();
    expect(screen.queryByLabelText('4 of 7 days')).toBeNull();
  });
});

describe('ActivityHeatmapStrip titleNode', () => {
  it('swaps the node for the readout while a day is selected and back when deselected', () => {
    jest.mocked(useTheme).mockReturnValue(resolveTheme('kinetic-scope', { isPlated: false }));
    render(
      <ChartTooltipProvider>
        <ActivityHeatmapStrip
          dayCount={30}
          endDate={endDate}
          title="Last 30 days"
          titleNode={<span>custom heading</span>}
          rows={rows(false)}
        />
        <ActivityHeatmapStrip
          dayCount={30}
          endDate={endDate}
          title="Other"
          rows={[
            {
              key: 'other',
              label: 'Other',
              icon: Dumbbell,
              days: [{ date: '2026-12-17', value: 1 }],
              describeValue: (n) => `${n} other`,
            },
          ]}
        />
      </ChartTooltipProvider>
    );

    expect(screen.getByText('custom heading')).toBeTruthy();
    expect(screen.queryByText('Last 30 days')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Dec 17: 3 meals/ }));
    expect(screen.queryByText('custom heading')).toBeNull();
    expect(screen.getByRole('heading', { name: /Dec 17: 3 meals/ })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Dec 17: 1 other/ }));
    expect(screen.getByText('custom heading')).toBeTruthy();
  });

  it('keeps the title heading when no titleNode is given', () => {
    renderStrip();

    expect(screen.getByRole('heading', { name: 'Last 30 days' })).toBeTruthy();
  });
});

describe('ActivityHeatmapStrip sideAccessory', () => {
  it('renders the accessory beside the lanes', () => {
    renderStrip({ sideAccessory: <span>side thing</span> });

    expect(screen.getByText('side thing')).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(60);
  });

  it('renders no accessory by default', () => {
    renderStrip();

    expect(screen.queryByText('side thing')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(60);
  });
});
