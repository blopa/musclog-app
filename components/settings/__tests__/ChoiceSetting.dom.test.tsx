import { fireEvent, render, screen } from '@testing-library/react';
import { LayoutGrid, Rows3 } from 'lucide-react-native';

import { ChoiceSetting } from '@/components/settings/ChoiceSetting';

type MenuItem = { title: string; selected: boolean; onPress: () => void };

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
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
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));

const options = ['daily', 'weekly'] as const;

const choices = {
  daily: { icon: LayoutGrid, labelKey: 'test.daily.label', descriptionKey: 'test.daily.text' },
  weekly: { icon: Rows3, labelKey: 'test.weekly.label', descriptionKey: 'test.weekly.text' },
};

function renderSetting(value: 'daily' | 'weekly', onChange = jest.fn()) {
  render(
    <ChoiceSetting
      title="Card"
      popupSubtitle="Pick one"
      value={value}
      options={options}
      choices={choices}
      onChange={onChange}
    />
  );

  return onChange;
}

describe('ChoiceSetting', () => {
  it('shows the selected option label on its row, with the menu closed', () => {
    renderSetting('weekly');

    expect(screen.getByText('Card|test.weekly.label')).toBeTruthy();
    expect(screen.queryByLabelText('test.daily.label')).toBeNull();
  });

  it('lists every option with the stored one selected when opened', () => {
    renderSetting('daily');

    fireEvent.click(screen.getByLabelText('row'));

    expect(screen.getByLabelText('test.daily.label').textContent).toBe('selected:test.daily.label');
    expect(screen.getByLabelText('test.weekly.label').textContent).toBe('test.weekly.label');
  });

  it('calls onChange with the picked value and closes the menu', () => {
    const onChange = renderSetting('daily');

    fireEvent.click(screen.getByLabelText('row'));
    fireEvent.click(screen.getByLabelText('test.weekly.label'));

    expect(onChange).toHaveBeenCalledWith('weekly');
    expect(screen.queryByLabelText('test.weekly.label')).toBeNull();
  });
});
