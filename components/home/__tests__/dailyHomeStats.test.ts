import type { EnergyBalance } from '@/utils/energyBalance';

import { buildDailyStatCells } from '../dailyHomeStats';

const balance = (over: Partial<EnergyBalance> = {}): EnergyBalance => ({
  burned: 2500,
  eaten: 2000,
  balance: 500,
  direction: 'deficit',
  ...over,
});

describe('buildDailyStatCells', () => {
  it('renders nothing when neither half of the strip has data', () => {
    expect(buildDailyStatCells({ steps: null, energyBalance: null })).toEqual([]);
  });

  it('renders the energy cells alone when steps are unavailable', () => {
    const cells = buildDailyStatCells({ steps: null, energyBalance: balance() });

    expect(cells.map((cell) => cell.key)).toEqual(['burned', 'eaten', 'balance']);
  });

  it('renders the steps cell alone when there is no calorie goal', () => {
    const cells = buildDailyStatCells({ steps: 8241, energyBalance: null });

    expect(cells).toEqual([expect.objectContaining({ key: 'steps', value: 8241 })]);
  });

  it('orders steps ahead of the energy cells when both are present', () => {
    const cells = buildDailyStatCells({ steps: 8241, energyBalance: balance() });

    expect(cells.map((cell) => cell.key)).toEqual(['steps', 'burned', 'eaten', 'balance']);
  });

  it('carries each cell its own value', () => {
    const cells = buildDailyStatCells({
      steps: 8241,
      energyBalance: balance({ burned: 2781, eaten: 1900, balance: 881 }),
    });

    expect(cells.map((cell) => cell.value)).toEqual([8241, 2781, 1900, 881]);
  });

  it.each([
    ['deficit', 'good'],
    ['surplus', 'caution'],
    ['even', 'neutral'],
  ] as const)('tones a %s balance as %s', (direction, tone) => {
    const cells = buildDailyStatCells({ steps: 8241, energyBalance: balance({ direction }) });
    const balanceCell = cells.find((cell) => cell.key === 'balance');

    expect(balanceCell?.tone).toBe(tone);
    expect(
      cells.filter((cell) => cell.key !== 'balance').every((cell) => cell.tone === 'neutral')
    ).toBe(true);
  });

  it('labels the balance cell by its direction', () => {
    const cells = buildDailyStatCells({
      steps: null,
      energyBalance: balance({ direction: 'surplus' }),
    });

    expect(cells.find((cell) => cell.key === 'balance')?.labelKey).toBe('home.dailyStats.surplus');
  });

  it('names every label as a complete translation key', () => {
    const cells = buildDailyStatCells({ steps: 8241, energyBalance: balance() });

    expect(cells.map((cell) => cell.labelKey)).toEqual([
      'home.dailyStats.steps',
      'home.dailyStats.burned',
      'home.dailyStats.eaten',
      'home.dailyStats.deficit',
    ]);
  });

  it('states the unit on every energy cell', () => {
    const cells = buildDailyStatCells({ steps: 8241, energyBalance: balance() });

    expect(cells.filter((cell) => cell.showsUnit).map((cell) => cell.key)).toEqual([
      'burned',
      'eaten',
      'balance',
    ]);
  });

  it('leaves the step count without a unit', () => {
    const cells = buildDailyStatCells({ steps: 8241, energyBalance: balance() });

    expect(cells.find((cell) => cell.key === 'steps')?.showsUnit).toBe(false);
  });

  it('leaves out the eaten cell when the card above already shows the calories', () => {
    const cells = buildDailyStatCells({
      steps: 8241,
      energyBalance: balance(),
      includeEaten: false,
    });

    expect(cells.map((cell) => cell.key)).toEqual(['steps', 'burned', 'balance']);
    expect(cells.find((cell) => cell.key === 'balance')?.value).toBe(500);
  });

  it('keeps the eaten cell by default, for the card that does not print it', () => {
    const cells = buildDailyStatCells({ steps: null, energyBalance: balance() });

    expect(cells.map((cell) => cell.key)).toContain('eaten');
  });

  it('keeps a zero step count as a rendered cell', () => {
    const cells = buildDailyStatCells({ steps: 0, energyBalance: null });

    expect(cells.map((cell) => cell.key)).toEqual(['steps']);
  });
});
