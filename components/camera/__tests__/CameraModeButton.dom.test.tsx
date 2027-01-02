import { fireEvent, render, screen } from '@testing-library/react';

import { CameraModeButton, CameraModeMenu } from '@/components/camera/CameraModeButton';
import { availableCameraModes } from '@/components/camera/cameraModeTraits';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('platework/src/hooks/usePlatedSkin', () => ({
  usePlatedSkin: jest.fn(() => ({ tones: { paper: { ink: '#000' } } })),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({ children, footer }: { children?: React.ReactNode; footer?: React.ReactNode }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}));

describe('CameraModeButton', () => {
  it('shows the mode name and opens on press', () => {
    const onPress = jest.fn();
    render(<CameraModeButton selection="auto" disabled={false} onPress={onPress} />);

    expect(screen.getByText('food.aiCamera.modes.auto')).toBeTruthy();
    fireEvent.click(screen.getByTestId('camera-mode-button'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows the barcode mode name', () => {
    render(<CameraModeButton selection="barcode-scan" disabled={false} onPress={jest.fn()} />);

    expect(screen.getByText('food.aiCamera.modes.barcodeScan')).toBeTruthy();
  });
});

describe('CameraModeButton with a flat skin', () => {
  it('renders without asking for a plated skin', () => {
    const { usePlatedSkin } = jest.requireMock('platework/src/hooks/usePlatedSkin');

    render(<CameraModeButton selection="auto" disabled={false} onPress={jest.fn()} />);

    expect(usePlatedSkin).not.toHaveBeenCalled();
  });
});

describe('CameraModeMenu', () => {
  const baseProps = {
    visible: true,
    selection: 'auto' as const,
    onSelect: jest.fn(),
    onClose: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('offers only auto and barcode when no AI is available', () => {
    render(
      <CameraModeMenu
        {...baseProps}
        modes={availableCameraModes({ canReadLabel: false, canReadMeal: false })}
      />
    );

    expect(screen.getByTestId('camera-mode-auto')).toBeTruthy();
    expect(screen.getByTestId('camera-mode-barcode-scan')).toBeTruthy();
    expect(screen.queryByTestId('camera-mode-ai-label-scan')).toBeNull();
    expect(screen.queryByTestId('camera-mode-ai-meal-photo')).toBeNull();
  });

  it('offers label and meal when both are available', () => {
    render(
      <CameraModeMenu
        {...baseProps}
        modes={availableCameraModes({ canReadLabel: true, canReadMeal: true })}
      />
    );

    expect(screen.getByTestId('camera-mode-ai-label-scan')).toBeTruthy();
    expect(screen.getByTestId('camera-mode-ai-meal-photo')).toBeTruthy();
  });

  it('calls onSelect with the chosen mode', () => {
    render(
      <CameraModeMenu
        {...baseProps}
        modes={availableCameraModes({ canReadLabel: true, canReadMeal: false })}
      />
    );

    fireEvent.click(screen.getByTestId('camera-mode-ai-label-scan'));

    expect(baseProps.onSelect).toHaveBeenCalledWith('ai-label-scan');
  });
});
