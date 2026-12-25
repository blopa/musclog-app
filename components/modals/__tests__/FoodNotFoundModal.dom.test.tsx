import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';

import { FoodNotFoundModal } from '@/components/modals/FoodNotFoundModal';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ skin: {}, iconSize: {}, colors: { accent: {}, text: {}, status: {} } }),
}));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/hooks/useIsCramped', () => ({ useIsCramped: () => true }));
jest.mock('@/utils/skin', () => ({ isPlated: () => false }));
jest.mock('@/components/skin/PlatedOptionRow', () => ({}));
jest.mock('@/components/skin/Sticker', () => ({}));
jest.mock('@/components/theme/ChevronIndicator', () => ({ ChevronIndicator: () => null }));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    title,
    subtitle,
    children,
  }: {
    title: string;
    subtitle: string;
    children: ReactNode;
  }) => (
    <div>
      <h1>{title}</h1>
      <p>{subtitle}</p>
      {children}
    </div>
  ),
}));

const renderSheet = (props: Partial<ComponentProps<typeof FoodNotFoundModal>>) =>
  render(<FoodNotFoundModal visible onClose={jest.fn()} {...props} />);

describe('FoodNotFoundModal', () => {
  it('shows the barcode that was looked up', () => {
    renderSheet({ barcode: '5901234123457' });

    expect(screen.getByText('5901234123457')).toBeTruthy();
    expect(screen.getByText('nutrition.foodNotFound')).toBeTruthy();
    expect(screen.queryByText('common.tryAgain')).toBeNull();
    expect(screen.queryByText('nutrition.readLabel')).toBeNull();
  });

  it('says a failed lookup failed and retries without closing', () => {
    const onClose = jest.fn();
    const onRetry = jest.fn();
    renderSheet({ barcode: '123', lookupFailed: true, onClose, onRetry });

    expect(screen.getByText('nutrition.lookupFailedTitle')).toBeTruthy();
    fireEvent.click(screen.getByText('common.tryAgain'));

    expect(onRetry).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says no barcode was read when there is none', () => {
    renderSheet({});

    expect(screen.getByText('food.aiCamera.noBarcodeFound')).toBeTruthy();
    expect(screen.queryByText('nutrition.barcodeLabel')).toBeNull();
  });

  it('runs an action and closes', () => {
    const onClose = jest.fn();
    const onReadLabel = jest.fn();
    renderSheet({ barcode: '123', onClose, onReadLabel });

    fireEvent.click(screen.getByText('nutrition.readLabel'));

    expect(onReadLabel).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
