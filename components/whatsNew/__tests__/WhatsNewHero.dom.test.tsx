import { render } from '@testing-library/react';

import { WhatsNewHero } from '@/components/whatsNew/WhatsNewHero';

const mockSkinBox = jest.fn((_props: { nested?: boolean }) => null);

jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: (props: { nested?: boolean }) => mockSkinBox(props),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/components/LoggyPose', () => ({
  LoggyPose: () => null,
  useLoggyVisible: () => false,
}));

it('draws each promise as a card with its own plate', () => {
  render(
    <WhatsNewHero
      copy={{
        titleKey: 'title',
        items: [
          { id: 'one', icon: 'camera', labelKey: 'one' },
          { id: 'two', icon: 'shield', labelKey: 'two' },
        ],
      }}
    />
  );

  expect(mockSkinBox).toHaveBeenCalledTimes(2);
  expect(mockSkinBox.mock.calls.map(([props]) => !!props.nested)).toEqual([false, false]);
});
