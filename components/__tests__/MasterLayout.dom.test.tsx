import { render, screen } from '@testing-library/react';

import { MasterLayout } from '@/components/MasterLayout';

jest.mock('@/components/navigation/BottomBar', () => ({
  BottomBar: () => <span>own bar</span>,
}));

jest.mock('@/components/skin/MemphisBackground', () => ({ MemphisBackground: () => null }));

describe('MasterLayout', () => {
  it('draws its own bar under a screen pushed over the tabs', () => {
    render(
      <MasterLayout>
        <span>content</span>
      </MasterLayout>
    );

    expect(screen.getByText('own bar')).toBeTruthy();
    expect(screen.getByText('content')).toBeTruthy();
  });
});
