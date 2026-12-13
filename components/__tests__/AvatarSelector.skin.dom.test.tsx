import { render } from '@testing-library/react';

import { AvatarSelector } from '@/components/AvatarSelector';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { getAvatarIcon } from '@/utils/avatarUtils';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: React.ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Path: host('path'),
    Rect: host('rect'),
  };
});

jest.mock(
  'lucide-react-native',
  () =>
    new Proxy(
      {},
      {
        get: (_, name) =>
          name === '__esModule'
            ? true
            : () => require('react').createElement('i', { 'data-icon': String(name) }),
      }
    )
);

const useThemeMock = useTheme as jest.Mock;

function renderSelector() {
  return render(
    <AvatarSelector
      label="Avatar"
      selectedAvatar="person"
      selectedColor="emerald"
      onAvatarSelect={jest.fn()}
      avatarOptions={[{ icon: 'person', component: getAvatarIcon('person') }]}
    />
  );
}

describe('AvatarSelector skin', () => {
  it('labels each color and exposes the selected color', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
    const { getByRole } = renderSelector();

    expect(
      getByRole('radio', { name: 'editPersonalInfo.colors.emerald' }).getAttribute('aria-checked')
    ).toBe('true');
    expect(
      getByRole('radio', { name: 'editPersonalInfo.colors.blue' }).getAttribute('aria-checked')
    ).toBe('false');
  });

  it('marks the chosen color with a dot on the flat skin', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
    const { container } = renderSelector();

    expect(container.querySelector('[data-icon="Check"]')).toBeNull();
  });

  it('draws sticker avatars and a checked swatch on the retro skin', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-retro']);
    const { container } = renderSelector();

    expect(container.querySelector('[data-icon="Check"]')).toBeTruthy();
  });
});
