import { render, screen } from '@testing-library/react';

import { ChatMealCard } from '@/components/cards/ChatMealCard';
import { ChatMealPlanCarousel } from '@/components/chat/ChatMealPlanCarousel';

let mockIntuitiveEatingMode = false;

jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('@/database/models/Food', () => ({ __esModule: true, default: class {} }));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('react-i18next', () => {
  const value = {
    t: (key: string, options?: { value?: number | string }) =>
      options?.value === undefined ? key : `${options.value}g`,
  };

  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: mockIntuitiveEatingMode }),
}));
jest.mock('@/hooks/useEnergyUnit', () => {
  const value = { toDisplay: (v: number) => v, unitLabel: 'kcal' };

  return { useEnergyUnit: () => value };
});
jest.mock('@/hooks/useFormatAppNumber', () => {
  const value = { formatRoundedDecimal: (v: number) => String(v) };

  return { useFormatAppNumber: () => value };
});
jest.mock('@/context/CoachPersonaContext', () => ({
  useCoachPersona: () => ({ avatarSource: { uri: 'avatar' }, displayName: 'Loggy' }),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SkinPressable: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  useSkinInk: () => undefined,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label }: { label: string }) => <button>{label}</button>,
}));

const meal = { calories: 640, protein: 48, carbs: 72, fats: 16 };

const cards = [
  {
    name: 'ChatMealCard',
    card: () => (
      <ChatMealCard
        meals={[{ ...meal, mealType: 'lunch', wasTracked: false }]}
        onViewDetails={jest.fn()}
      />
    ),
  },
  {
    name: 'ChatMealPlanCarousel',
    card: () => <ChatMealPlanCarousel meals={[{ ...meal, id: 'a', name: 'Rice bowl' }]} />,
  },
];

describe.each(cards)('$name', ({ card }) => {
  beforeEach(() => {
    mockIntuitiveEatingMode = false;
  });

  it('shows the numbers with translated macro letters', () => {
    const { container } = render(card());

    for (const key of ['proteinShort', 'carbsShort', 'fatShort']) {
      expect(screen.getByText((text) => text.startsWith(`food.macros.${key}`))).toBeTruthy();
    }

    for (const value of ['640', '48g', '72g', '16g']) {
      expect(container.textContent).toContain(value);
    }
  });

  it('hides every number in intuitive eating mode', () => {
    mockIntuitiveEatingMode = true;
    const { container } = render(card());

    for (const value of ['640', '48g', '72g', '16g']) {
      expect(container.textContent).not.toContain(value);
    }
  });
});
