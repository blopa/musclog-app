/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';
import { createElement } from 'react';

import { WorkoutCard } from '@/components/cards/WorkoutCard';

const mockT = jest.fn((key: string, options?: { count?: number }) => `${key}:${options?.count}`);

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: mockT }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: { accent: { primary: '#000' }, text: {}, background: {}, border: {} },
    iconSize: { xs: 12, sm: 16, md: 20 },
  }),
}));
jest.mock('@/components/StartWorkoutButton', () => ({ StartWorkoutButton: () => null }));
jest.mock('platework/src/skin/Sticker', () => ({ Sticker: () => null }));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('platework/src/components/MenuButton', () => ({ MenuButton: () => null }));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: unknown }) => children,
}));

describe('WorkoutCard exercise count', () => {
  beforeEach(() => {
    mockT.mockClear();
  });

  it('asks for the plural key with the count so one exercise reads singular', () => {
    render(createElement(WorkoutCard, { name: 'Push', exerciseCount: 1 }));

    expect(mockT).toHaveBeenCalledWith('workouts.exerciseCountLabel', {
      count: 1,
      formattedCount: '1',
    });
    expect(screen.getByText('workouts.exerciseCountLabel:1')).toBeTruthy();
    expect(mockT).not.toHaveBeenCalledWith('workouts.exercises');
  });
});
