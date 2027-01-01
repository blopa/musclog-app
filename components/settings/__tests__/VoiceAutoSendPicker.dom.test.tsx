import { fireEvent, render, screen } from '@testing-library/react';

import { VoiceAutoSendPicker } from '@/components/settings/VoiceAutoSendPicker';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';

type MenuItem = { title: string; selected: boolean; onPress: () => void };

jest.mock('lucide-react-native', () => ({ Timer: () => null, TimerOff: () => null }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: jest.fn() }));
jest.mock('@/database/services/SettingsService', () => ({
  __esModule: true,
  SettingsService: { set: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('platework/src/components/SettingsCard', () => ({
  SettingsCard: ({
    title,
    subtitle,
    onPress,
  }: {
    title: string;
    subtitle: string;
    onPress: () => void;
  }) => {
    const { Pressable, Text } = require('react-native');

    return (
      <Pressable accessibilityRole="button" accessibilityLabel="row" onPress={onPress}>
        <Text>{`${title}|${subtitle}`}</Text>
      </Pressable>
    );
  },
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({ visible, items }: { visible: boolean; items: MenuItem[] }) => {
    const { Pressable, Text } = require('react-native');

    return visible
      ? items.map((item) => (
          <Pressable
            key={item.title}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            onPress={item.onPress}
          >
            <Text>{item.selected ? `selected:${item.title}` : item.title}</Text>
          </Pressable>
        ))
      : null;
  },
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options?.seconds !== undefined ? `${key}:${options.seconds}` : key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));

const settings = useSettings as jest.Mock;
const set = SettingsService.set as jest.Mock;

function openPicker(voiceAutoSendSeconds: number) {
  settings.mockReturnValue({ voiceAutoSendSeconds });
  render(<VoiceAutoSendPicker parentVisible />);
  fireEvent.click(screen.getByLabelText('row'));
}

describe('VoiceAutoSendPicker', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    set.mockResolvedValue(undefined);
  });

  it('shows the stored wait on its row, with the menu closed', () => {
    settings.mockReturnValue({ voiceAutoSendSeconds: 5 });
    render(<VoiceAutoSendPicker parentVisible />);

    expect(
      screen.getByText('voiceInput.autoSend.title|voiceInput.autoSend.seconds:5')
    ).toBeTruthy();
    expect(screen.queryByLabelText('voiceInput.autoSend.off')).toBeNull();
  });

  it('offers the six options with the stored one selected', () => {
    openPicker(5);

    expect(
      screen
        .getAllByRole('button')
        .map((option) => option.getAttribute('aria-label'))
        .filter((label) => label !== 'row')
    ).toEqual([
      'voiceInput.autoSend.off',
      'voiceInput.autoSend.seconds:2',
      'voiceInput.autoSend.seconds:3',
      'voiceInput.autoSend.seconds:5',
      'voiceInput.autoSend.seconds:10',
      'voiceInput.autoSend.seconds:15',
    ]);
    expect(screen.getAllByText(/^selected:/).map((node) => node.textContent)).toEqual([
      'selected:voiceInput.autoSend.seconds:5',
    ]);
  });

  it('stores the chosen number of seconds', () => {
    openPicker(2);

    fireEvent.click(screen.getByLabelText('voiceInput.autoSend.seconds:15'));

    expect(set).toHaveBeenCalledWith(SETTINGS.voiceAutoSendSeconds, 15);
  });

  it('stores 0 when Off is chosen', () => {
    openPicker(10);

    fireEvent.click(screen.getByLabelText('voiceInput.autoSend.off'));

    expect(set).toHaveBeenCalledWith(SETTINGS.voiceAutoSendSeconds, 0);
  });
});
