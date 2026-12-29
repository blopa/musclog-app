import { render, screen } from '@testing-library/react';
import { GenericCard } from 'platework/src/components/GenericCard';
import { useSurfaceColor } from 'platework/src/context/SurfaceColorContext';

const mockTheme = () => require('@/theme').THEMES['kinetic-depth'];

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => mockTheme() }));

function SurfaceProbe() {
  return <span data-testid="surface">{useSurfaceColor()}</span>;
}

describe('GenericCard surface', () => {
  it('has a card fill that differs from the page, so the cases below can tell them apart', () => {
    const { colors } = mockTheme();

    expect(colors.background.card).not.toBe(colors.background.primary);
    expect(colors.background.cardElevated).not.toBe(colors.background.card);
  });

  it('tells what is inside a flat card to fade into the card fill, not the page', () => {
    render(
      <GenericCard>
        <SurfaceProbe />
      </GenericCard>
    );

    expect(screen.getByTestId('surface').textContent).toBe(mockTheme().colors.background.card);
  });

  it('does the same for a raised card with its own fill', () => {
    render(
      <GenericCard variant="raised">
        <SurfaceProbe />
      </GenericCard>
    );

    expect(screen.getByTestId('surface').textContent).toBe(
      mockTheme().colors.background.cardElevated
    );
  });

  it('does the same for the hero card', () => {
    render(
      <GenericCard variant="hero">
        <SurfaceProbe />
      </GenericCard>
    );

    expect(screen.getByTestId('surface').textContent).toBe(
      mockTheme().colors.colorfulCard.background
    );
  });
});
