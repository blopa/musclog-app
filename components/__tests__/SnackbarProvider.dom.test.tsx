import { fireEvent, render, screen } from '@testing-library/react';
import { Pressable, Text } from 'react-native';

import { SnackbarProvider, useSnackbar } from '@/context/SnackbarContext';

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

  it('dismisses with the default action label', () => {
    renderHarness();
    showFoodLogged();

    fireEvent.click(screen.getByText('OK'));

    expect(screen.queryByText('Food logged')).toBeNull();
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
