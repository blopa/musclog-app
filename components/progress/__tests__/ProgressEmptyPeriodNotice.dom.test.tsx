/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';

import { ProgressEmptyPeriodNotice } from '@/components/progress/ProgressEmptyPeriodNotice';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));

describe('ProgressEmptyPeriodNotice', () => {
  it('says what is missing for each empty section and offers all time', () => {
    const onShowAll = jest.fn();

    render(
      <ProgressEmptyPeriodNotice sections={['bodyMetrics', 'workouts']} onShowAll={onShowAll} />
    );

    expect(screen.getByText('progress.emptyPeriod.bodyMetrics')).toBeTruthy();
    expect(screen.getByText('progress.emptyPeriod.workouts')).toBeTruthy();
    expect(screen.queryByText('progress.emptyPeriod.nutrition')).toBeNull();

    fireEvent.click(screen.getByText('common.showAllTime'));

    expect(onShowAll).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when every section has data', () => {
    const { container } = render(<ProgressEmptyPeriodNotice sections={[]} onShowAll={jest.fn()} />);

    expect(container.innerHTML).toBe('');
  });
});
