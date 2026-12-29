import { fireEvent, render, screen } from '@testing-library/react';

import { WhatsNewThemePreview } from '@/components/whatsNew/WhatsNewThemePreview';
import type { WhatsNewBlock } from '@/utils/whatsNew/schema';

jest.mock('@/components/LoggyPose', () => ({
  LoggyPose: ({ pose }: { pose: string }) =>
    require('react').createElement('span', { 'data-testid': 'loggy' }, pose),
  useLoggyVisible: () => true,
}));
jest.mock('@/context/ThemeContext', () => ({
  ThemeScope: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/database/services/SettingsService', () => ({ SettingsService: {} }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-retro'],
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const block: Extract<WhatsNewBlock, { type: 'theme' }> = {
  id: 'retro',
  type: 'theme',
  themeId: 'kinetic-retro',
  pose: 'celebrating',
  titleKey: 'whatsNew.title',
  descriptionKey: 'whatsNew.description',
  toggleLabelKey: 'whatsNew.toggle',
};

test.each([
  ['system', false],
  ['kinetic-retro', true],
] as const)('on %s the switch asks for the opposite', (preference, enabled) => {
  const setEnabled = jest.fn(async () => undefined);
  render(
    <WhatsNewThemePreview block={block} themePreview={{ preference, saving: false, setEnabled }} />
  );

  expect(screen.getByRole('heading', { name: 'whatsNew.title' })).toBeTruthy();
  expect(screen.getByTestId('loggy').textContent).toBe('celebrating');

  fireEvent.click(screen.getByText('whatsNew.toggle'));

  expect(setEnabled).toHaveBeenCalledWith('kinetic-retro', !enabled);
});
