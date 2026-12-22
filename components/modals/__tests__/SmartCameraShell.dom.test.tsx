import { fireEvent, render, screen } from '@testing-library/react';

import { SmartCameraShell } from '@/components/modals/SmartCameraShell';

jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      background: { scrim90: '#000' },
      text: { alwaysWhite: '#fff' },
      gradients: { cameraOverlay: ['#000', '#000', '#000'] },
      overlay: { scrim90: '#000' },
    },
  }),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => {
    const { createElement } = jest.requireActual<typeof import('react')>('react');
    return createElement('button', { type: 'button', onClick: onPress }, label);
  },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ children }: { children: unknown }) => children,
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/components/SmartCameraActions', () => ({
  SmartCameraTopActions: () => null,
  SmartCameraBottomActions: () => null,
}));
jest.mock('@/components/SmartCameraFrame', () => ({
  SMALL_SCREEN_HEIGHT: 0,
  SmartCameraFrame: () => null,
}));
jest.mock('@/components/SmartCameraModePicker', () => ({ SmartCameraModePicker: () => null }));
jest.mock('@/components/CameraProcessingIndicator', () => ({
  CameraProcessingIndicator: () => null,
}));

const baseProps = {
  visible: true,
  onClose: jest.fn(),
  onRequestPermission: jest.fn(),
  cameraSlot: null,
  isLoading: false,
  cameraMode: 'barcode-scan' as const,
  flashEnabled: false,
  onFlashToggle: jest.fn(),
  onGalleryPress: jest.fn(),
};

describe('SmartCameraShell permission gate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('offers a Close button that calls onClose when permission is denied', () => {
    render(<SmartCameraShell {...baseProps} permissionGranted={false} permissionStatus="denied" />);

    expect(screen.getByText('food.aiCamera.permissionRequired')).toBeTruthy();
    expect(screen.getByText('food.aiCamera.grantPermission')).toBeTruthy();
    fireEvent.click(screen.getByText('common.close'));
    expect(baseProps.onClose).toHaveBeenCalledTimes(1);
  });

  it('explains a missing camera and hides the grant button when status is restricted', () => {
    render(
      <SmartCameraShell {...baseProps} permissionGranted={false} permissionStatus="restricted" />
    );

    expect(screen.getByText('food.aiCamera.noCamera')).toBeTruthy();
    expect(screen.queryByText('food.aiCamera.permissionRequired')).toBeNull();
    expect(screen.queryByText('food.aiCamera.grantPermission')).toBeNull();
    fireEvent.click(screen.getByText('common.close'));
    expect(baseProps.onClose).toHaveBeenCalledTimes(1);
  });
});
