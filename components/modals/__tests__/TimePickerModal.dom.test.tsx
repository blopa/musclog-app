import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { TimePickerModal } from '@/components/modals/TimePickerModal';

let mockModalScrolls: boolean | undefined;

jest.mock('react-native', () => {
  const { createElement, forwardRef } = jest.requireActual('react');
  const ScrollView = forwardRef(
    (
      { children, nestedScrollEnabled }: { children: ReactNode; nestedScrollEnabled?: boolean },
      _ref: unknown
    ) =>
      createElement('div', { 'data-testid': 'wheel', 'data-nested': nestedScrollEnabled }, children)
  );

  return { ...jest.requireActual('react-native'), ScrollView };
});
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    skin: require('platework/theme/skin').FLAT_SKIN,
    borderRadius: { tag: 4 },
    typography: { fontSize: { xxs: 10, sm: 14, '2xl': 24, '8xl': 96 } },
    colors: {
      accent: { primary: '#00ff00' },
      background: {
        card: '#000000',
        cardElevated: '#111111',
        ink5: '#222222',
        ink10: '#333333',
        ink12: '#444444',
        primary: '#000000',
        scrim30: '#555555',
      },
      text: { primary: '#ffffff', secondary: '#888888', alwaysWhite: '#ffffff' },
    },
  }),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    footer,
    scrollable = true,
  }: {
    children: ReactNode;
    footer: ReactNode;
    scrollable?: boolean;
  }) => {
    mockModalScrolls = scrollable;

    return (
      <>
        {children}
        {footer}
      </>
    );
  },
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SkinPressable: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  useSkinInk: () => undefined,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));

const selected = new Date(2020, 0, 15, 4, 10);

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 5, 2, 16, 34, 56));
});

afterEach(() => {
  jest.useRealTimers();
});

describe('TimePickerModal', () => {
  it('picks the current time of day and keeps the date', () => {
    const onTimeSelect = jest.fn();
    render(
      <TimePickerModal
        visible
        title="time"
        selectedTime={selected}
        onClose={jest.fn()}
        onTimeSelect={onTimeSelect}
      />
    );

    fireEvent.click(screen.getByText('timePicker.now'));
    expect(onTimeSelect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('timePicker.confirmTime'));

    expect(onTimeSelect).toHaveBeenCalledWith(new Date(2020, 0, 15, 16, 34));
  });

  it('leaves the time alone until confirmed', () => {
    const onTimeSelect = jest.fn();
    const onClose = jest.fn();
    render(
      <TimePickerModal
        visible
        title="time"
        selectedTime={selected}
        onClose={onClose}
        onTimeSelect={onTimeSelect}
      />
    );

    fireEvent.click(screen.getByText('timePicker.now'));
    expect(onTimeSelect).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('timePicker.clearSelection'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onTimeSelect).not.toHaveBeenCalled();
  });
});

it('scrolls on a screen too short for it, wheels included', () => {
  render(
    <TimePickerModal
      visible
      title="time"
      selectedTime={selected}
      onClose={jest.fn()}
      onTimeSelect={jest.fn()}
    />
  );

  expect(mockModalScrolls).toBe(true);
  expect(screen.getAllByTestId('wheel').map((wheel) => wheel.dataset.nested)).toEqual([
    'true',
    'true',
  ]);
});
