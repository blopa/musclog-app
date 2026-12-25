import { act, fireEvent, render, screen } from '@testing-library/react';

import { NavigationMenu } from '@/components/NavigationMenu';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { bottomBarHeight } from '@/utils/bottomBarInset';

let mockBarLayout: ((event: { nativeEvent: { layout: { height: number } } }) => void) | null = null;

jest.mock('react-native', () => {
  const native = jest.requireActual('react-native-web');
  const React = require('react');
  const Component = native.Pressable;

  return {
    ...native,
    View: ({ onLayout, ...props }: any) => {
      if (onLayout) {
        mockBarLayout = onLayout;
      }

      return React['createElement'](native.View, props);
    },
    Pressable: ({ accessibilityState, ...props }: any) =>
      React['createElement'](
        'div',
        {
          'data-selected': accessibilityState?.selected,
          'data-disabled': accessibilityState?.disabled,
        },
        React['createElement'](Component, props)
      ),
  };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('expo-router', () => ({
  useIsFocused: () => mockIsFocused,
  usePathname: () => '/app',
  useRouter: () => ({ navigate: mockNavigate, prefetch: jest.fn() }),
}));
jest.mock('@/components/CoachContext', () => ({
  useCoach: () => ({ openCoach: mockOpenCoach }),
}));
jest.mock('@/context/SmartCameraContext', () => ({
  useSmartCamera: () => ({ openCamera: mockOpenCamera }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaFrame: () => ({ width: 400, height: 800, x: 0, y: 0 }),
}));
jest.mock('@/utils/feedbackHaptics', () => ({ selectionHaptic: jest.fn() }));
jest.mock('@/hooks/usePressRipple', () => ({ usePressRipple: jest.fn(() => ({})) }));
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: (key: string) => mockLabels[key] ?? key }),
}));
jest.mock('@/hooks/useMeasuredWidth', () => ({
  useMeasuredWidth: () => ({ width: 69, fontScale: 1, onLayout: jest.fn() }),
}));
jest.mock('@/components/CameraView', () => ({ useHasCamera: () => false }));
jest.mock('@/components/CoachUnreadBadgeIcon', () => ({ CoachUnreadBadgeIcon: () => null }));
jest.mock('@/components/navigation/CenterNavControl', () => ({ CenterNavControl: () => null }));
jest.mock('@/hooks/useAppSafeAreaInsets', () => ({ useAppSafeAreaInsets: () => ({ bottom: 0 }) }));
jest.mock('@/hooks/useNavigationItems', () => ({
  isNavItemAvailable: () => true,
  useNavigationItems: () => ({
    rawSlots: mockSlots,
    isCycleActive: false,
  }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    navCenterAction: 'camera',
    voiceAutoSendSeconds: 0,
    trackingFocus: 'both',
    isAiConfigured: false,
  }),
}));
jest.mock('@/hooks/useSpeechAvailability', () => ({ useSpeechAvailability: () => ({}) }));
jest.mock('@/hooks/useWeeklyReviewStatus', () => ({ useWeeklyReviewStatus: () => null }));
jest.mock('@/services/speech/speechSetupPrompt', () => ({ openSpeechSetup: jest.fn() }));
jest.mock('@/utils/speechAvailability', () => ({ isSpeechReady: () => false }));
jest.mock('@/utils/voiceInput', () => ({
  resolveNavCenterAction: () => null,
  canSwitchCenterAction: () => false,
}));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockNavigate = jest.fn();
const mockOpenCoach = jest.fn();
const mockOpenCamera = jest.fn();
let mockIsFocused = false;
const mockSelectionHaptic = jest.requireMock('@/utils/feedbackHaptics')
  .selectionHaptic as jest.Mock;
let mockSlots = { 1: 'workouts', 2: 'food', 3: 'settings' };
let mockLabels: Record<string, string> = {};
const theme = jest.mocked(useTheme);
const pressRipple = jest.requireMock('@/hooks/usePressRipple').usePressRipple as jest.Mock;

describe('NavigationMenu skin', () => {
  beforeEach(() => {
    mockBarLayout = null;
    mockIsFocused = false;
    mockNavigate.mockClear();
    mockOpenCoach.mockClear();
    mockOpenCamera.mockClear();
    mockSelectionHaptic.mockClear();
    pressRipple.mockClear();
    mockSlots = { 1: 'workouts', 2: 'food', 3: 'settings' };
    mockLabels = {};
  });

  it.each(['kinetic-depth', 'kinetic-retro'] as const)(
    'gives one selection haptic for every destination tap in %s',
    (themeName) => {
      theme.mockReturnValue(THEMES[themeName]);
      mockSlots = { 1: 'workouts', 2: 'profile', 3: 'coach' };
      const onCoachPress = jest.fn();
      render(
        <NavigationMenu onCoachPress={onCoachPress} onCameraPress={jest.fn()} frameHeight={800} />
      );

      for (const name of [
        'home.navigation.home',
        'home.navigation.workouts',
        'home.navigation.profile',
        'home.navigation.coach',
      ]) {
        fireEvent.click(screen.getByRole('button', { name }));
      }

      expect(mockSelectionHaptic).toHaveBeenCalledTimes(4);
      expect(mockNavigate).toHaveBeenCalledTimes(2);
      expect(onCoachPress).toHaveBeenCalledTimes(1);
    }
  );

  it('keeps flat destinations and navigation', () => {
    theme.mockReturnValue(THEMES['kinetic-depth']);
    const { container } = render(
      <NavigationMenu onCoachPress={jest.fn()} onCameraPress={jest.fn()} frameHeight={800} />
    );
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: 'home.navigation.workouts' }));
    expect(mockNavigate).toHaveBeenCalled();
  });

  it('ripples each flat destination as soon as it is touched', () => {
    theme.mockReturnValue(THEMES['kinetic-depth']);
    render(<NavigationMenu onCoachPress={jest.fn()} onCameraPress={jest.fn()} frameHeight={800} />);

    expect(pressRipple).toHaveBeenCalledTimes(4);
    expect(pressRipple).toHaveBeenCalledWith('neutral', { delayed: false });
  });

  it('draws the selected chip and retains navigation', () => {
    const retro = THEMES['kinetic-retro'];
    theme.mockReturnValue(retro);
    render(<NavigationMenu onCoachPress={jest.fn()} onCameraPress={jest.fn()} frameHeight={800} />);
    const home = screen.getByRole('button', { name: 'home.navigation.home' });
    expect(home.parentElement?.getAttribute('data-selected')).toBe('true');
    const label = screen.getByText('home.navigation.home');
    const face = label.parentElement as HTMLElement;
    expect(face.style.borderTopWidth).toBe(`${retro.skin.outline.regular}px`);
    expect(face.style.backgroundColor).toBe('rgb(153, 232, 133)');
    expect(label.style.color).toBe('rgb(0, 0, 0)');
    expect(face.style.borderTopColor).toBe('rgba(0,0,0,1.00)');
    expect((face.parentElement?.parentElement as HTMLElement).style.paddingRight).toBe(
      `${retro.skin.plateOffset.sm}px`
    );
    fireEvent.click(screen.getByRole('button', { name: 'home.navigation.workouts' }));
    expect(mockNavigate).toHaveBeenCalled();
  });

  it('shrinks a plated label to its slot and keeps the side padding off it', () => {
    theme.mockReturnValue(THEMES['kinetic-retro']);
    mockLabels = {
      'home.navigation.home': 'Workouts',
      'home.navigation.workouts': 'Тренировки',
      'home.navigation.food': 'Food',
    };
    render(<NavigationMenu onCoachPress={jest.fn()} onCameraPress={jest.fn()} frameHeight={800} />);

    const long = screen.getByText('Тренировки');
    expect(long.style.fontSize).toBe('10px');
    expect(screen.getByText('Workouts').style.fontSize).toBe('12px');
    expect(screen.getByText('Food').style.fontSize).toBe('12px');
    expect((screen.getByText('Workouts').parentElement as HTMLElement).style.minWidth).toBe('62px');

    const inactive = long.parentElement as HTMLElement;
    expect(inactive.style.paddingLeft).toBe('0px');
    expect(inactive.style.borderLeftWidth).toBe('0px');
  });

  it('leaves the flat labels at their class size', () => {
    theme.mockReturnValue(THEMES['kinetic-depth']);
    mockLabels = { 'home.navigation.workouts': 'Тренировки' };
    render(<NavigationMenu onCoachPress={jest.fn()} onCameraPress={jest.fn()} frameHeight={800} />);

    expect(screen.getByText('Тренировки').style.fontSize).toBe('');
  });

  it('reads coach context directly when no override is passed', () => {
    theme.mockReturnValue(THEMES['kinetic-depth']);
    mockSlots = { 1: 'workouts', 2: 'profile', 3: 'coach' };
    render(<NavigationMenu />);

    fireEvent.click(screen.getByRole('button', { name: 'home.navigation.coach' }));
    expect(mockOpenCoach).toHaveBeenCalledTimes(1);
    expect(mockOpenCoach).toHaveBeenCalledWith();
  });

  it('hides with display none and reports zero bar height while staying mounted', () => {
    theme.mockReturnValue(THEMES['kinetic-depth']);
    mockIsFocused = true;
    const { container, rerender } = render(<NavigationMenu visible />);

    act(() => {
      mockBarLayout?.({ nativeEvent: { layout: { height: 72 } } });
    });
    expect(bottomBarHeight()).toBe(72);
    expect((container.firstElementChild as HTMLElement).style.display).not.toBe('none');

    rerender(<NavigationMenu visible={false} />);
    expect(bottomBarHeight()).toBe(0);
    expect((container.firstElementChild as HTMLElement).style.display).toBe('none');
    expect(screen.getByRole('button', { name: 'home.navigation.home', hidden: true })).toBeTruthy();

    rerender(<NavigationMenu visible />);
    expect(bottomBarHeight()).toBe(72);
    expect((container.firstElementChild as HTMLElement).style.display).not.toBe('none');
  });
});
