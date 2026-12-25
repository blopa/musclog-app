import { render, screen } from '@testing-library/react';

import { MasterLayout } from '@/components/MasterLayout';
import { BarBelowContext } from '@/components/navigation/BarBelowContext';

jest.mock('@/components/navigation/BottomBar', () => ({
  BottomBar: () => <span>own bar</span>,
}));

jest.mock('@/components/skin/MemphisBackground', () => ({ MemphisBackground: () => null }));

const view = (barBelow: boolean) => (
  <BarBelowContext value={barBelow}>
    <MasterLayout>
      <span>content</span>
    </MasterLayout>
  </BarBelowContext>
);

describe('MasterLayout', () => {
  it('draws its own bar on a screen the navigator gives none', () => {
    render(view(false));

    expect(screen.getByText('own bar')).toBeTruthy();
    expect(screen.getByText('content')).toBeTruthy();
  });

  it('does not draw a second bar over the one the navigator draws', () => {
    render(view(true));

    expect(screen.queryByText('own bar')).toBeNull();
    expect(screen.getByText('content')).toBeTruthy();
  });
});
