import { render, screen, within } from '@testing-library/react';

import { TextReaderCards } from '@/components/localModels/TextReaderCards';

let mockInstalled: string[] = [];

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/services/textReader', () => ({ isTextReaderRequired: true }));
jest.mock('@/hooks/useTextReader', () => ({
  useTextReader: () => ({ canReadText: false, hasDownloadedReader: mockInstalled.length > 0 }),
}));
jest.mock('@/services/localModels/modelStore', () => ({
  localTextReaderStores: { large: { id: 'large' }, small: { id: 'small' } },
}));
jest.mock('@/hooks/useLocalModel', () => ({
  useLocalModel: (store: { id: string }) => ({
    state: { kind: mockInstalled.includes(store.id) ? 'ready' : 'notInstalled' },
    updateAvailable: false,
  }),
}));
jest.mock('@/components/localModels/LocalModelCard', () => ({
  LocalModelCard: ({
    store,
    note,
    replaceNotice,
  }: {
    store: { id: string };
    note?: string;
    replaceNotice?: string;
  }) => (
    <div data-testid={store.id}>
      <span>{note}</span>
      <span>{replaceNotice}</span>
    </div>
  ),
}));

const card = (id: string) => within(screen.getByTestId(id));

beforeEach(() => {
  mockInstalled = [];
});

it('offers both readers with what sets each apart', () => {
  render(<TextReaderCards />);

  expect(card('large').getByText('textReader.model.note.large')).toBeTruthy();
  expect(card('small').getByText('textReader.model.note.small')).toBeTruthy();
  expect(screen.queryByText('textReader.model.replaces')).toBeNull();
});

it.each([
  ['large', 'small'],
  ['small', 'large'],
])('warns that getting the %s one removes the installed %s one', (offered, installed) => {
  mockInstalled = [installed];

  render(<TextReaderCards />);

  expect(card(offered).getByText('textReader.model.replaces')).toBeTruthy();
  expect(card(installed).queryByText('textReader.model.replaces')).toBeNull();
});
