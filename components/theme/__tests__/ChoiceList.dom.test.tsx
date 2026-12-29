import { fireEvent, render, screen } from '@testing-library/react';
import { Pencil } from 'lucide-react-native';
import { ChoiceList } from 'platework/src/components/ChoiceList';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock(
  'lucide-react-native',
  () =>
    new Proxy(
      { __esModule: true },
      {
        get: (target, name) => (name in target ? target[name as keyof typeof target] : () => null),
      }
    )
);
jest.mock('react-native-svg', () => {
  const host = () => null;

  return {
    __esModule: true,
    default: host,
    Circle: host,
    G: host,
    Path: host,
    Polygon: host,
    Rect: host,
  };
});
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

describe.each(['kinetic-depth', 'kinetic-retro'] as const)('ChoiceList (%s)', (themeId) => {
  beforeEach(() => jest.mocked(useTheme).mockReturnValue(THEMES[themeId]));

  it('offers one radio per choice and a separate action', () => {
    const pickSecond = jest.fn();
    const edit = jest.fn();
    render(
      <ChoiceList
        choices={[
          { key: 'a', title: 'First', selected: true, onPress: jest.fn(), testID: 'choice-a' },
          { key: 'b', title: 'Second', selected: false, onPress: pickSecond, testID: 'choice-b' },
        ]}
        action={{ title: 'Edit', icon: Pencil, onPress: edit, testID: 'edit' }}
      />
    );

    expect(screen.getAllByRole('radio')).toHaveLength(2);
    fireEvent.click(screen.getByTestId('choice-b'));
    fireEvent.click(screen.getByTestId('edit'));

    expect(pickSecond).toHaveBeenCalledTimes(1);
    expect(edit).toHaveBeenCalledTimes(1);
  });
});
