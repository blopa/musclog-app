import { fireEvent, render, screen, within } from '@testing-library/react';
import { Pressable, Text, View } from 'react-native';

import { SnackbarHost } from '@/components/SnackbarHost';
import { SnackbarProvider, useSnackbar } from '@/context/SnackbarContext';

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

const onUndo = jest.fn();

function Harness({ modalOpen }: { modalOpen: boolean }) {
  const { showSnackbar } = useSnackbar();

  return (
    <>
      <SnackbarHost isRoot />
      <Pressable
        onPress={() =>
          showSnackbar('success', 'Serving logged', {
            duration: 0,
            action: 'Undo',
            onAction: onUndo,
          })
        }
      >
        <Text>Log serving</Text>
      </Pressable>
      {modalOpen ? (
        <View testID="planner-modal">
          <Text>Meal planning</Text>
          <SnackbarHost />
        </View>
      ) : null}
    </>
  );
}

function renderHarness(modalOpen: boolean) {
  return render(
    <SnackbarProvider>
      <Harness modalOpen={modalOpen} />
    </SnackbarProvider>
  );
}

describe('web snackbar inside an open modal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the snackbar in the app dock when no modal is open', () => {
    renderHarness(false);

    fireEvent.click(screen.getByText('Log serving'));

    const docks = screen.getAllByTestId('snackbar-dock');
    expect(docks).toHaveLength(1);
    expect(within(docks[0]).getByText('Undo')).toBeTruthy();
  });

  it('draws the snackbar inside the modal so the modal cannot cover Undo', () => {
    renderHarness(true);

    fireEvent.click(screen.getByText('Log serving'));

    const modal = screen.getByTestId('planner-modal');
    expect(within(modal).getByText('Undo')).toBeTruthy();
    expect(screen.getAllByText('Undo')).toHaveLength(1);
  });

  it('keeps the snackbar when the touch lands on Undo in the modal and runs the action', () => {
    renderHarness(true);
    fireEvent.click(screen.getByText('Log serving'));

    const undo = screen.getByText('Undo');
    fireEvent.pointerDown(undo);

    expect(screen.getByText('Undo')).toBeTruthy();

    fireEvent.click(undo);

    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Serving logged')).toBeNull();
  });

  it('moves the snackbar back to the app dock when the modal closes', () => {
    const { rerender } = renderHarness(true);
    fireEvent.click(screen.getByText('Log serving'));

    rerender(
      <SnackbarProvider>
        <Harness modalOpen={false} />
      </SnackbarProvider>
    );

    expect(screen.getAllByTestId('snackbar-dock')).toHaveLength(1);
    expect(screen.getByText('Undo')).toBeTruthy();
  });
});
