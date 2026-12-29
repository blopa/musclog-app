import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { FoodNotFoundModal } from '@/components/modals/FoodNotFoundModal';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ skin: {}, iconSize: {}, colors: { accent: {}, text: {}, status: {} } }),
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: () => true }));
jest.mock('platework/src/theme/skin', () => ({ isPlated: () => false }));
jest.mock('platework/src/skin/PlatedOptionRow', () => ({}));
jest.mock('platework/src/skin/Sticker', () => ({}));
jest.mock('platework/src/components/ChevronIndicator', () => ({ ChevronIndicator: () => null }));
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

describe('FoodNotFoundModal', () => {
  it('shows the barcode that was looked up', () => {
    render(
      <FoodNotFoundModal visible onClose={jest.fn()} kind="notFound" barcode="5901234123457" />
    );

    expect(screen.getByText('5901234123457')).toBeTruthy();
    expect(screen.getByText('nutrition.foodNotFound')).toBeTruthy();
    expect(screen.queryByText('common.tryAgain')).toBeNull();
    expect(screen.queryByText('nutrition.readLabel')).toBeNull();
  });

  it('says a failed lookup failed and retries without closing', () => {
    const onClose = jest.fn();
    const onRetry = jest.fn();
    render(
      <FoodNotFoundModal
        visible
        onClose={onClose}
        kind="lookupFailed"
        barcode="123"
        onRetry={onRetry}
      />
    );

    expect(screen.getByText('nutrition.lookupFailedTitle')).toBeTruthy();
    fireEvent.click(screen.getByText('common.tryAgain'));

    expect(onRetry).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says no barcode was read when there is none', () => {
    render(<FoodNotFoundModal visible onClose={jest.fn()} kind="noBarcodeInPhoto" />);

    expect(screen.getByText('food.aiCamera.noBarcodeFound')).toBeTruthy();
    expect(screen.queryByText('nutrition.barcodeLabel')).toBeNull();
  });

  it('runs an action and closes', () => {
    const onClose = jest.fn();
    const onReadLabel = jest.fn();
    render(
      <FoodNotFoundModal
        visible
        onClose={onClose}
        kind="notFound"
        barcode="123"
        onReadLabel={onReadLabel}
      />
    );

    fireEvent.click(screen.getByText('nutrition.readLabel'));

    expect(onReadLabel).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
