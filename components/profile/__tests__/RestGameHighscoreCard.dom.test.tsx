import { render, screen } from '@testing-library/react';

import { RestGameHighscoreCard } from '../RestGameHighscoreCard';

let mockRestGame = false;
let mockHighscore: number | null = null;

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ restGame: mockRestGame }) }));
jest.mock('@/hooks/useRestGameHighscore', () => ({
  useRestGameHighscore: () => mockHighscore,
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: { accent: { primary: '#000' }, tint: { primary20: '#111' } },
    iconSize: { md: 20 },
  }),
}));

beforeEach(() => {
  mockRestGame = false;
  mockHighscore = null;
});

test('is hidden while the rest game is switched off', () => {
  mockHighscore = 12;
  render(<RestGameHighscoreCard />);
  expect(screen.queryByText('profile.restGame.title')).toBeNull();
  expect(screen.queryByText('12')).toBeNull();
});

test('shows the stored high score while the rest game is on', () => {
  mockRestGame = true;
  mockHighscore = 12;
  render(<RestGameHighscoreCard />);
  expect(screen.getByText('profile.restGame.title')).toBeTruthy();
  expect(screen.getByText('profile.restGame.description')).toBeTruthy();
  expect(screen.getByText('12')).toBeTruthy();
});

test('shows a placeholder until the high score has been read', () => {
  mockRestGame = true;
  render(<RestGameHighscoreCard />);
  expect(screen.getByText('–')).toBeTruthy();
});
