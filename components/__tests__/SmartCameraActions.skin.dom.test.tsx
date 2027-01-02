import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { SmartCameraBottomActions, SmartCameraTopActions } from '@/components/SmartCameraActions';
import { SmartCameraModePicker } from '@/components/SmartCameraModePicker';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('lucide-react-native', () => {
  const icon = (name: string) => () =>
    require('react').createElement('span', { 'data-icon': name });

  return {
    Check: icon('check'),
    FileText: icon('file-text'),
    Images: icon('images'),
    Lightbulb: icon('lightbulb'),
    LightbulbOff: icon('lightbulb-off'),
    ScanBarcode: icon('scan-barcode'),
    Search: icon('search'),
    Sparkles: icon('sparkles'),
    X: icon('x'),
  };
});

jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));

jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

const useThemeMock = useTheme as jest.Mock;

const SKINS = [
  ['flat', THEMES['kinetic-depth']],
  ['retro', THEMES['kinetic-retro']],
] as const;

function renderBottom(overrides: Partial<Parameters<typeof SmartCameraBottomActions>[0]> = {}) {
  const handlers = {
    onGalleryPress: jest.fn(),
    onShutterPress: jest.fn(),
  };
  render(
    <SmartCameraBottomActions
      controlsLocked={false}
      onGalleryPress={handlers.onGalleryPress}
      onShutterPress={handlers.onShutterPress}
      {...overrides}
    />
  );
  return handlers;
}

describe('SmartCameraActions skin', () => {
  describe.each(SKINS)('on the %s skin', (_label, theme) => {
    beforeEach(() => {
      useThemeMock.mockReturnValue(theme);
    });

    it('calls onClose and onFlashToggle from the top actions', () => {
      const onClose = jest.fn();
      const onFlashToggle = jest.fn();
      render(<SmartCameraTopActions onClose={onClose} onFlashToggle={onFlashToggle} />);

      fireEvent.click(screen.getByLabelText('common.close'));
      fireEvent.click(screen.getByLabelText('common.a11y.turnFlashOn'));

      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onFlashToggle).toHaveBeenCalledTimes(1);
    });

    it('calls onGalleryPress and onShutterPress from the bottom actions', () => {
      const { onGalleryPress, onShutterPress } = renderBottom();

      fireEvent.click(screen.getByLabelText('common.a11y.chooseFromGallery'));
      fireEvent.click(screen.getByLabelText('common.a11y.takePhoto'));

      expect(onGalleryPress).toHaveBeenCalledTimes(1);
      expect(onShutterPress).toHaveBeenCalledTimes(1);
    });

    it('draws no shutter when there is no onShutterPress', () => {
      renderBottom({ onShutterPress: undefined });

      expect(screen.getByLabelText('common.a11y.chooseFromGallery')).toBeTruthy();
      expect(screen.queryByLabelText('common.a11y.takePhoto')).toBeNull();
    });

    it('draws the check instead of the shutter once there is something to confirm', () => {
      const onConfirmPress = jest.fn();
      const { onShutterPress } = renderBottom({ onConfirmPress });

      fireEvent.click(screen.getByLabelText('food.aiCamera.liveLabel.check'));

      expect(onConfirmPress).toHaveBeenCalledTimes(1);
      expect(onShutterPress).not.toHaveBeenCalled();
      expect(screen.queryByLabelText('common.a11y.takePhoto')).toBeNull();
      expect(document.querySelector('[data-icon="check"]')).not.toBeNull();
    });

    it('calls onModeChange with the mode of the tab pressed', () => {
      const onModeChange = jest.fn();
      render(
        <SmartCameraModePicker
          cameraMode="barcode-scan"
          disabled={false}
          isSmallScreen={false}
          isAiEnabled
          modes={['barcode-scan', 'ai-label-scan', 'ai-meal-photo']}
          onModeChange={onModeChange}
        />
      );

      fireEvent.click(screen.getByText('food.aiCamera.modes.labelScan'));
      fireEvent.click(screen.getByText('food.aiCamera.modes.mealPhoto'));

      expect(onModeChange).toHaveBeenNthCalledWith(1, 'ai-label-scan');
      expect(onModeChange).toHaveBeenNthCalledWith(2, 'ai-meal-photo');
    });

    it('calls the label tab a label scan when there is no AI', () => {
      render(
        <SmartCameraModePicker
          cameraMode="ai-label-scan"
          disabled={false}
          isSmallScreen={false}
          isAiEnabled={false}
          modes={['barcode-scan', 'ai-label-scan']}
          onModeChange={jest.fn()}
        />
      );

      expect(screen.getByText('food.aiCamera.modes.liveLabelScan')).toBeTruthy();
      expect(screen.queryByText('food.aiCamera.modes.labelScan')).toBeNull();
    });

    it('omits the meal tab when AI vision is not enabled', () => {
      render(
        <SmartCameraModePicker
          cameraMode="barcode-scan"
          disabled={false}
          isSmallScreen={false}
          isAiEnabled
          modes={['barcode-scan', 'ai-label-scan']}
          onModeChange={jest.fn()}
        />
      );

      expect(screen.getByText('food.aiCamera.modes.barcodeScan')).toBeTruthy();
      expect(screen.queryByText('food.aiCamera.modes.mealPhoto')).toBeNull();
    });
  });

  it('disables gallery and shutter while controls are locked on the retro skin', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-retro']);
    const { onGalleryPress, onShutterPress } = renderBottom({ controlsLocked: true });

    const gallery = screen.getByLabelText('common.a11y.chooseFromGallery');
    const shutter = screen.getByLabelText('common.a11y.takePhoto');
    expect(
      gallery.hasAttribute('disabled') || gallery.getAttribute('aria-disabled') === 'true'
    ).toBe(true);
    expect(
      shutter.hasAttribute('disabled') || shutter.getAttribute('aria-disabled') === 'true'
    ).toBe(true);

    fireEvent.click(gallery);
    fireEvent.click(shutter);
    expect(onGalleryPress).not.toHaveBeenCalled();
    expect(onShutterPress).not.toHaveBeenCalled();
  });
});
