import { fireEvent, render, screen } from '@testing-library/react';

import { WhatsNewPhrases } from '@/components/whatsNew/WhatsNewPhrases';
import type { WhatsNewBlock } from '@/utils/whatsNew/schema';

let mockLoggyVisible = true;
let mockCramped = false;
const mockSkinBox = jest.fn(
  (_props: { nested?: boolean; onLayout?: unknown; style?: { minHeight?: number } }) => null
);

jest.mock('platework/src/skin/SkinBox', () => ({
  ...jest.requireActual('platework/src/skin/SkinBox'),
  SkinBox: ({ children, ...props }: { children: React.ReactNode }) => {
    mockSkinBox(props);
    return require('react').createElement('div', null, children);
  },
}));

// Loggy's art needs Reanimated's native runtime; the pose he is asked for is what matters here.
jest.mock('@/components/LoggyPose', () => ({
  LoggyPose: ({ pose }: { pose: string }) =>
    require('react').createElement('span', { 'data-testid': 'loggy' }, pose),
  useLoggyVisible: () => mockLoggyVisible,
}));
jest.mock('@/database/services/SettingsService', () => ({ SettingsService: {} }));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: () => mockCramped }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));

const block: Extract<WhatsNewBlock, { type: 'phrases' }> = {
  id: 'phrases',
  type: 'phrases',
  titleKey: 'whatsNew.title',
  descriptionKey: 'whatsNew.description',
  items: [
    {
      id: 'meal',
      icon: 'flame',
      pose: 'eating',
      sayKey: 'whatsNew.meal.say',
      labelKey: 'whatsNew.meal.label',
      descriptionKey: 'whatsNew.meal.description',
    },
    {
      id: 'run',
      icon: 'activity',
      pose: 'running',
      sayKey: 'whatsNew.run.say',
      labelKey: 'whatsNew.run.label',
      descriptionKey: 'whatsNew.run.description',
    },
  ],
};

beforeEach(() => {
  mockLoggyVisible = true;
  mockCramped = false;
});

test('opens on the first sentence, and tapping another changes Loggy and the answer', () => {
  render(<WhatsNewPhrases block={block} />);

  expect(screen.getByTestId('loggy').textContent).toBe('eating');
  expect(screen.getByText('whatsNew.meal.description')).toBeTruthy();

  fireEvent.click(screen.getByRole('radio', { name: 'whatsNew.run.say' }));

  expect(screen.getByTestId('loggy').textContent).toBe('running');
  expect(screen.getByText('whatsNew.run.description')).toBeTruthy();
  expect(screen.queryByText('whatsNew.meal.description')).toBeNull();
  expect(screen.getByRole('radio', { name: 'whatsNew.run.say' }).getAttribute('aria-checked')).toBe(
    'true'
  );
});

test('the answer box has a plate and never measures itself through it', () => {
  render(<WhatsNewPhrases block={block} />);

  const [box] = mockSkinBox.mock.calls.at(-1)!;

  expect(box.nested).toBeFalsy();
  expect(box.onLayout).toBeUndefined();
  expect(box.style?.minHeight).toBeUndefined();
});

test.each([
  ['Loggy is turned off', () => (mockLoggyVisible = false)],
  ['the window is cramped', () => (mockCramped = true)],
])('answers without him when %s', (_reason, arrange) => {
  arrange();
  render(<WhatsNewPhrases block={block} />);

  expect(screen.queryByTestId('loggy')).toBeNull();
  expect(screen.getByText('whatsNew.meal.description')).toBeTruthy();
});
