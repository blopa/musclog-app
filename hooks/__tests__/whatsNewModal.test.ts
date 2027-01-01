import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';

import { WhatsNewModal } from '@/components/whatsNew/WhatsNewModal';
import type { WhatsNewFlow } from '@/utils/whatsNew/flow';

const mockSwipe: {
  enabled: boolean;
  onEnd: ((event: { translationX: number; translationY: number }) => void) | null;
} = { enabled: false, onEnd: null };
jest.mock('react-native-gesture-handler', () => {
  const { ScrollView, View } = require('react-native');
  const gesture: any = {};
  for (const method of [
    'maxPointers',
    'activeOffsetX',
    'activeOffsetY',
    'failOffsetX',
    'failOffsetY',
    'runOnJS',
    'onUpdate',
    'onFinalize',
  ]) {
    gesture[method] = () => gesture;
  }
  gesture.enabled = (value: boolean) => {
    mockSwipe.enabled = value;
    return gesture;
  };
  gesture.onEnd = (callback: (event: { translationX: number; translationY: number }) => void) => {
    mockSwipe.onEnd = callback;
    return gesture;
  };

  return {
    Gesture: { Pan: () => gesture },
    GestureDetector: ({ children }: any) => children,
    GestureHandlerRootView: View,
    ScrollView,
  };
});

// The tour tests exercise navigation and dismissal; decorative art pulls in Reanimated's
// native animation runtime, which is unavailable in this jsdom project.
jest.mock('@/components/LoggyPose', () => ({
  LoggyPose: () => null,
  useLoggyVisible: () => true,
}));
jest.mock('@/database/services/SettingsService', () => ({ SettingsService: {} }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
let mockPreference = 'system';
jest.mock('@/context/ThemeContext', () => ({
  useThemeContext: () => ({ themePreference: mockPreference }),
}));
jest.mock('@/services/themeAppIcon', () => ({ syncAppIconWithTheme: jest.fn(async () => false) }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/whatsNew/WhatsNewThemePreview', () => ({
  WhatsNewThemePreview: () => null,
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String }),
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useSpeechAvailability', () => ({
  useSpeechAvailability: () => ({
    readiness: 'ready',
    provider: 'system',
    model: null,
    reason: null,
  }),
}));
jest.mock('@/hooks/useWhatsNewChoiceValues', () => ({
  useWhatsNewChoiceValues: () => ({ values: {}, errors: {}, saving: {} }),
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress, disabled }: any) =>
    require('react').createElement('button', { onClick: onPress, disabled }, label),
}));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({ label, onPress, disabled }: any) =>
    require('react').createElement('button', { onClick: onPress, disabled }, label),
}));
jest.mock('platework/src/components/IconButton', () => ({
  IconButton: ({ accessibilityLabel, onPress, disabled }: any) =>
    require('react').createElement('button', {
      onClick: onPress,
      disabled,
      'aria-label': accessibilityLabel,
    }),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children, onClose, closable }: any) =>
    visible
      ? require('react').createElement(
          'section',
          null,
          require('react').createElement(
            'button',
            { onClick: onClose, disabled: !closable },
            'System back'
          ),
          children
        )
      : null,
}));
jest.mock('@/components/modals/WorkoutSettingsModal', () => ({
  WorkoutSettingsModal: ({ onClose }: any) =>
    require('react').createElement('button', { onClick: onClose }, 'Close settings'),
}));
jest.mock('@/components/modals/WorkoutImportModal', () => ({
  WorkoutImportModal: ({ onClose }: any) =>
    require('react').createElement('button', { onClick: onClose }, 'Close import'),
}));
jest.mock('@/components/modals/PremiumModal', () => ({
  PremiumModal: ({ onClose }: any) =>
    require('react').createElement('button', { onClick: onClose }, 'Close premium'),
}));
jest.mock('@/components/modals/LogCardioModal', () => ({
  LogCardioModal: ({ onClose }: any) =>
    require('react').createElement('button', { onClick: onClose }, 'Close cardio'),
}));
jest.mock('@/components/modals/CloudSettingsModal', () => ({
  CloudSettingsModal: ({ onClose }: any) =>
    require('react').createElement('button', { onClick: onClose }, 'Close cloud'),
}));
jest.mock('@/components/modals/TextReaderSettingsModal', () => ({
  TextReaderSettingsModal: ({ onClose }: any) =>
    require('react').createElement('button', { onClick: onClose }, 'Close label reader'),
}));
jest.mock('@/components/modals/SupporterModal', () => ({
  SupporterModal: ({ onClose }: any) =>
    require('react').createElement('button', { onClick: onClose }, 'Close supporter'),
}));

const flow: WhatsNewFlow = {
  releaseVersions: ['2.13.1'],
  truncated: false,
  intro: null,
  pages: [
    {
      key: 'settings',
      version: '2.13.1',
      blocks: [
        {
          id: 'settings',
          type: 'action',
          action: 'openWorkoutSettings',
          labelKey: 'whatsNew.openSettings',
        },
        { id: 'cardio', type: 'action', action: 'openCardioLog', labelKey: 'whatsNew.openCardio' },
        {
          id: 'import',
          type: 'action',
          action: 'openWorkoutImport',
          labelKey: 'whatsNew.openImport',
          primary: true,
        },
      ],
    },
    {
      key: 'review',
      version: '2.13.1',
      blocks: [
        {
          id: 'review',
          type: 'action',
          action: 'openWeeklyReview',
          labelKey: 'whatsNew.openReview',
        },
      ],
    },
  ],
};
function setup(onDismiss = jest.fn(async () => undefined)) {
  const onNavigate = jest.fn();
  const props = { visible: true, flow, onDismiss, onNavigate };
  return { ...render(createElement(WhatsNewModal, props)), props, onDismiss, onNavigate };
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name, exact: true }));
const swipe = (translationX: number, translationY = 0) =>
  act(() => mockSwipe.onEnd?.({ translationX, translationY }));

beforeEach(() => {
  mockPreference = 'system';
  jest.clearAllMocks();
});

test('syncs the icon once after a successful close only when the preference changed', async () => {
  const { syncAppIconWithTheme } = require('@/services/themeAppIcon');
  const onDismiss = jest.fn(async () => undefined).mockRejectedValueOnce(new Error('disk'));
  const { rerender, props } = setup(onDismiss);
  mockPreference = 'kinetic-retro';
  rerender(createElement(WhatsNewModal, props));
  click('System back');
  await screen.findByRole('alert');
  expect(syncAppIconWithTheme).not.toHaveBeenCalled();
  click('System back');
  await waitFor(() => expect(syncAppIconWithTheme).toHaveBeenCalledTimes(1));
  expect(syncAppIconWithTheme).toHaveBeenCalledWith('kinetic-retro');
});

test('does not sync the icon if the original preference is restored', async () => {
  const { syncAppIconWithTheme } = require('@/services/themeAppIcon');
  const { rerender, props, onDismiss } = setup();
  mockPreference = 'kinetic-retro';
  rerender(createElement(WhatsNewModal, props));
  mockPreference = 'system';
  rerender(createElement(WhatsNewModal, props));
  click('System back');
  await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
  expect(syncAppIconWithTheme).not.toHaveBeenCalled();
});

test('child modals return to the same page without dismissing and clear when the parent closes', () => {
  const { onDismiss, rerender, props } = setup();
  click('whatsNew.next');
  click('whatsNew.openSettings');
  expect((screen.getByRole('button', { name: 'System back' }) as HTMLButtonElement).disabled).toBe(
    true
  );
  click('System back');
  expect(onDismiss).not.toHaveBeenCalled();
  click('Close settings');
  expect(screen.getByRole('button', { name: 'whatsNew.openSettings' })).toBeTruthy();
  click('whatsNew.openCardio');
  expect(screen.getByRole('button', { name: 'Close cardio' })).toBeTruthy();
  rerender(createElement(WhatsNewModal, { ...props, visible: false }));
  rerender(createElement(WhatsNewModal, props));
  expect(screen.queryByRole('button', { name: 'Close cardio' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'whatsNew.intro.title' })).toBeTruthy();
});
test('the import button opens the import flow inside the tour and returns to its page', () => {
  const { onDismiss } = setup();
  click('whatsNew.next');
  click('whatsNew.openImport');
  click('Close import');
  expect(onDismiss).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'whatsNew.openImport' })).toBeTruthy();
});
test('the label reader button opens its settings inside the tour', () => {
  const { props, onDismiss } = setup();
  const labelFlow: WhatsNewFlow = {
    ...flow,
    pages: [
      {
        key: 'labelReader',
        version: '2.24.11',
        blocks: [
          {
            id: 'reader',
            type: 'action',
            action: 'openLabelReader',
            labelKey: 'whatsNew.openLabelReader',
            primary: true,
          },
        ],
      },
    ],
  };
  cleanup();
  render(createElement(WhatsNewModal, { ...props, flow: labelFlow }));
  click('whatsNew.openLabelReader');
  click('Close label reader');
  expect(screen.getByRole('button', { name: 'whatsNew.openLabelReader' })).toBeTruthy();
  expect(onDismiss).not.toHaveBeenCalled();
});

test('route actions wait for dismissal persistence, then navigate exactly once', async () => {
  let resolve!: () => void;
  const onDismiss = jest.fn(
    () =>
      new Promise<void>((done) => {
        resolve = done;
      })
  );
  const { onNavigate } = setup(onDismiss);
  click('whatsNew.next');
  click('whatsNew.next');
  click('whatsNew.openReview');
  expect(onNavigate).not.toHaveBeenCalled();
  click('whatsNew.openReview');
  expect(onDismiss).toHaveBeenCalledTimes(1);
  await act(async () => resolve());
  expect(onNavigate).toHaveBeenCalledWith('/app/weekly-review');
});
test('failed route dismissal stays open, reports an error, and permits retry', async () => {
  const onDismiss = jest.fn(async () => undefined).mockRejectedValueOnce(new Error('disk'));
  const { onNavigate } = setup(onDismiss);
  click('whatsNew.next');
  click('whatsNew.next');
  click('whatsNew.openReview');
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'whatsNew.dismissFailed');
  expect(onNavigate).not.toHaveBeenCalled();
  click('whatsNew.openReview');
  await waitFor(() => expect(onNavigate).toHaveBeenCalledTimes(1));
});
test.each(['skip', 'back', 'done'])('%s dismisses the tour', async (method) => {
  const { onDismiss, onNavigate } = setup();
  if (method === 'skip') {
    fireEvent.click(screen.getAllByRole('button', { name: 'whatsNew.skip' }).at(-1)!);
  } else if (method === 'back') {
    click('System back');
  } else {
    click('whatsNew.next');
    click('whatsNew.next');
    click('whatsNew.done');
  }
  await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
  expect(onNavigate).not.toHaveBeenCalled();
});

test('the intro offers Skip and Next side by side, and Skip dismisses without paging', async () => {
  const { onDismiss } = setup();
  expect(screen.getByRole('button', { name: 'whatsNew.next' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'whatsNew.back' })).toBeNull();
  const skips = screen.getAllByRole('button', { name: 'whatsNew.skip' });
  expect(skips).toHaveLength(2);
  fireEvent.click(skips[skips.length - 1]);
  await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
});

test('Skip becomes Back after the intro, and the intro lists what the tour covers', () => {
  setup();
  expect(screen.getByText('whatsNew.intro.inside')).toBeTruthy();
  expect(screen.getByText('whatsNew.openSettings')).toBeTruthy();
  expect(screen.getByText('whatsNew.openReview')).toBeTruthy();
  click('whatsNew.next');
  expect(screen.getAllByRole('button', { name: 'whatsNew.skip' })).toHaveLength(1);
  click('whatsNew.back');
  expect(screen.getByRole('heading', { name: 'whatsNew.intro.title' })).toBeTruthy();
});

test('a release headline without promises of its own still lists the pages, replayed too', () => {
  const props = { visible: true, onDismiss: jest.fn(), onNavigate: jest.fn() };
  render(
    createElement(WhatsNewModal, {
      ...props,
      flow: { ...flow, intro: { titleKey: 'whatsNew.releaseTitle' } },
    })
  );

  expect(screen.getByRole('heading', { name: 'whatsNew.releaseTitle' })).toBeTruthy();
  expect(screen.getByText('whatsNew.intro.inside')).toBeTruthy();
});

test('a release banner with its own promises replaces the list of a single release', () => {
  const props = { visible: true, onDismiss: jest.fn(), onNavigate: jest.fn() };
  render(
    createElement(WhatsNewModal, {
      ...props,
      flow: {
        ...flow,
        intro: {
          titleKey: 'whatsNew.releaseTitle',
          items: [{ id: 'one', icon: 'bot', labelKey: 'whatsNew.promise' }],
        },
      },
    })
  );

  expect(screen.getByText('whatsNew.promise')).toBeTruthy();
  expect(screen.queryByText('whatsNew.intro.inside')).toBeNull();
});

test('a one-page tour opens on its page, pins the main button and says Done once it was used', async () => {
  const onDismiss = jest.fn(async () => undefined);
  const single: WhatsNewFlow = {
    releaseVersions: ['2.19.0'],
    truncated: false,
    intro: null,
    pages: [
      {
        key: 'supporter',
        version: '2.19.0',
        blocks: [
          { id: 'info', type: 'info', titleKey: 'whatsNew.spot' },
          {
            id: 'open',
            type: 'action',
            action: 'openSupporter',
            labelKey: 'whatsNew.support',
            primary: true,
          },
        ],
      },
    ],
  };
  render(
    createElement(WhatsNewModal, { visible: true, flow: single, onDismiss, onNavigate: jest.fn() })
  );

  expect(screen.getByRole('heading', { name: 'whatsNew.spot' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'whatsNew.intro.title' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'whatsNew.next' })).toBeNull();
  expect(screen.getAllByRole('button', { name: 'whatsNew.support' })).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'whatsNew.notNow' })).toBeTruthy();

  click('whatsNew.support');
  click('Close supporter');
  expect(onDismiss).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'whatsNew.notNow' })).toBeNull();

  click('whatsNew.done');
  await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
});

test('swiping left and right moves between pages and never past either end', () => {
  const { onDismiss } = setup();
  expect(screen.getByRole('heading', { name: 'whatsNew.intro.title' })).toBeTruthy();
  swipe(120);
  expect(screen.getByRole('heading', { name: 'whatsNew.intro.title' })).toBeTruthy();
  swipe(-120);
  expect(screen.getByRole('button', { name: 'whatsNew.openSettings' })).toBeTruthy();
  swipe(-120);
  expect(screen.getByRole('button', { name: 'whatsNew.openReview' })).toBeTruthy();
  swipe(-120);
  expect(screen.getByRole('button', { name: 'whatsNew.openReview' })).toBeTruthy();
  swipe(120);
  expect(screen.getByRole('button', { name: 'whatsNew.openSettings' })).toBeTruthy();
  expect(onDismiss).not.toHaveBeenCalled();
});

test('a short or mostly vertical drag does not change the page', () => {
  setup();
  swipe(-20);
  swipe(-60, 90);
  expect(screen.getByRole('heading', { name: 'whatsNew.intro.title' })).toBeTruthy();
});

test('the swipe is off while a child sheet is open and for a one-page tour', () => {
  setup();
  expect(mockSwipe.enabled).toBe(true);
  click('whatsNew.next');
  click('whatsNew.openSettings');
  expect(mockSwipe.enabled).toBe(false);
  click('Close settings');
  expect(mockSwipe.enabled).toBe(true);
  cleanup();
  render(
    createElement(WhatsNewModal, {
      visible: true,
      flow: { ...flow, pages: [flow.pages[0]] },
      onDismiss: jest.fn(async () => undefined),
      onNavigate: jest.fn(),
    })
  );
  expect(mockSwipe.enabled).toBe(false);
});
