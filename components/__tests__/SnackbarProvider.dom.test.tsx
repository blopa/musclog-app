import { act, fireEvent, render, screen } from '@testing-library/react';
import { Pressable, Text } from 'react-native';

import { SnackbarProvider, useSnackbar } from '@/context/SnackbarContext';
import { errorHaptic } from '@/utils/feedbackHaptics';
import type { SnackbarOptions } from '@/utils/snackbarService';
import { SNACKBAR_DEFAULT_MS } from '@/utils/snackbarTiming';

jest.mock('@/utils/feedbackHaptics');
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string) => (key === 'snackbar.ok' ? 'OK' : key),
    i18n: { language: 'en-US' },
  }),
}));

const onSearch = jest.fn();
const onAction = jest.fn();

function Harness({ undo = false }: { undo?: boolean }) {
  const { showSnackbar } = useSnackbar();

  return (
    <>
      <Pressable
        onPress={() =>
          showSnackbar(
            'success',
            'Food logged',
            undo ? { duration: 0, action: 'Undo', onAction } : { duration: 0 }
          )
        }
      >
        <Text>Log food</Text>
      </Pressable>
      <Pressable onPress={onSearch}>
        <Text>Search for food</Text>
      </Pressable>
    </>
  );
}

function renderHarness(undo = false) {
  render(
    <SnackbarProvider>
      <Harness undo={undo} />
    </SnackbarProvider>
  );
}

function showFoodLogged() {
  fireEvent.click(screen.getByText('Log food'));
}

describe('SnackbarProvider outside touches', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('dismisses on an outside touch without swallowing it', () => {
    renderHarness();
    showFoodLogged();

    expect(screen.getByText('Food logged')).toBeTruthy();

    const search = screen.getByText('Search for food');
    fireEvent.pointerDown(search);
    fireEvent.click(search);

    expect(screen.queryByText('Food logged')).toBeNull();
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it('stays visible when the touch lands on the snackbar itself', () => {
    renderHarness();
    showFoodLogged();

    fireEvent.pointerDown(screen.getByText('Food logged'));

    expect(screen.getByText('Food logged')).toBeTruthy();
  });

  it('runs the action and dismisses when its button is pressed', () => {
    renderHarness(true);
    showFoodLogged();

    const undo = screen.getByText('Undo');
    fireEvent.pointerDown(undo);
    fireEvent.click(undo);

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Food logged')).toBeNull();
  });

  it('gives a snackbar that stays until dismissed an OK button', () => {
    renderHarness();
    showFoodLogged();

    fireEvent.click(screen.getByText('OK'));

    expect(screen.queryByText('Food logged')).toBeNull();
  });

  it('lets taps through the dock it floats in', () => {
    renderHarness();

    const dock = screen.getByTestId('snackbar-dock');

    expect(getComputedStyle(dock).pointerEvents).toBe('none');
  });

  it('just presses the button when no snackbar is showing', () => {
    renderHarness();

    const search = screen.getByText('Search for food');
    fireEvent.pointerDown(search);
    fireEvent.click(search);

    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it('shows a new snackbar after an outside dismissal', () => {
    renderHarness();
    showFoodLogged();

    fireEvent.pointerDown(screen.getByText('Search for food'));

    expect(screen.queryByText('Food logged')).toBeNull();

    showFoodLogged();

    expect(screen.getByText('Food logged')).toBeTruthy();
  });
});

function Messages({ options }: { options?: SnackbarOptions }) {
  const { showSnackbar } = useSnackbar();

  return (
    <>
      <Pressable onPress={() => showSnackbar('success', 'First', options)}>
        <Text>Show first</Text>
      </Pressable>
      <Pressable onPress={() => showSnackbar('error', 'Second', options)}>
        <Text>Show second</Text>
      </Pressable>
    </>
  );
}

function Kinded({ type }: { type: 'success' | 'error' }) {
  const { showSnackbar } = useSnackbar();

  return (
    <Pressable onPress={() => showSnackbar(type, 'Saved', { duration: 0 })}>
      <Text>Show kind</Text>
    </Pressable>
  );
}

describe('SnackbarProvider haptics', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('plays the error haptic once for an error snackbar', () => {
    render(
      <SnackbarProvider>
        <Kinded type="error" />
      </SnackbarProvider>
    );

    fireEvent.click(screen.getByText('Show kind'));

    expect(errorHaptic).toHaveBeenCalledTimes(1);
  });

  it('plays no haptic for a success snackbar', () => {
    render(
      <SnackbarProvider>
        <Kinded type="success" />
      </SnackbarProvider>
    );

    fireEvent.click(screen.getByText('Show kind'));

    expect(errorHaptic).not.toHaveBeenCalled();
  });
});

describe('SnackbarProvider queueing and timing', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('replaces the snackbar on screen instead of stacking a second one', () => {
    render(
      <SnackbarProvider>
        <Messages />
      </SnackbarProvider>
    );

    fireEvent.click(screen.getByText('Show first'));
    fireEvent.click(screen.getByText('Show second'));

    expect(screen.queryByText('First')).toBeNull();
    expect(screen.getByText('Second')).toBeTruthy();
  });

  it('shows no button on a timed message without an action', () => {
    render(
      <SnackbarProvider>
        <Messages />
      </SnackbarProvider>
    );

    fireEvent.click(screen.getByText('Show first'));

    expect(screen.queryByText('OK')).toBeNull();
    expect(screen.queryByRole('button', { name: 'OK' })).toBeNull();
  });

  it('hides a message after its duration and keeps a newer one', async () => {
    jest.useFakeTimers();
    render(
      <SnackbarProvider>
        <Messages />
      </SnackbarProvider>
    );

    fireEvent.click(screen.getByText('Show first'));
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      jest.advanceTimersByTime(SNACKBAR_DEFAULT_MS - 1);
    });
    expect(screen.getByText('First')).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.queryByText('First')).toBeNull();
  });

  it('does not let an older timer hide the message that replaced it', async () => {
    jest.useFakeTimers();
    render(
      <SnackbarProvider>
        <Messages />
      </SnackbarProvider>
    );

    fireEvent.click(screen.getByText('Show first'));
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      jest.advanceTimersByTime(SNACKBAR_DEFAULT_MS - 100);
    });
    fireEvent.click(screen.getByText('Show second'));
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      jest.advanceTimersByTime(200);
    });

    expect(screen.getByText('Second')).toBeTruthy();
  });
});
