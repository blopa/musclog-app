import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { GoalWizardModal } from '@/components/modals/GoalWizardModal';
import { UserMetricService } from '@/database/services/UserMetricService';
import { bodyDisplayRange } from '@/utils/bodyLimits';

let mockUnits: 'metric' | 'imperial' = 'metric';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatDecimal: (v: number) => String(v),
  }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    units: mockUnits,
    weightUnit: mockUnits === 'imperial' ? 'lbs' : 'kg',
  }),
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: {
    getUserBodyWeightKgForVolume: jest.fn(),
    getLatest: jest.fn(),
  },
}));

jest.mock('platework/src/components/InfoCard', () => ({ InfoCard: () => null }));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    footer,
    children,
  }: {
    visible: boolean;
    footer: React.ReactNode;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('platework/src/skin/PlatedOptionRow', () => ({
  PlatedOptionCard: ({ children, onPress }: { children: unknown; onPress: () => void }) => (
    <button onClick={onPress}>
      {typeof children === 'function' ? children({ ink: '#000', inkSoft: '#666' }) : children}
    </button>
  ),
  PlatedOptionTile: () => null,
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/skin/SkinSurface', () => ({
  SkinSurface: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button onClick={onPress} disabled={disabled}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/StepperInlineInput', () => ({
  StepperInlineInput: ({
    label,
    value,
    onIncrement,
    onDecrement,
    onChangeValue,
  }: {
    label: string;
    value: number;
    onIncrement: () => void;
    onDecrement: () => void;
    onChangeValue?: (value: number) => void;
  }) => (
    <div>
      <span data-testid="goal-weight-value">{value}</span>
      <button onClick={onIncrement}>{`+ ${label}`}</button>
      <button onClick={onDecrement}>{`- ${label}`}</button>
      <input
        aria-label={label}
        value={String(value)}
        onChange={(event) => onChangeValue?.(Number(event.target.value))}
      />
    </div>
  ),
}));

const WEIGHT_LABEL = 'goalsManagement.goalWizard.goalWeight.label';

async function openGoalWeightStep(units: 'metric' | 'imperial', currentWeightKg: number) {
  mockUnits = units;
  (UserMetricService.getUserBodyWeightKgForVolume as jest.Mock).mockResolvedValue(currentWeightKg);
  (UserMetricService.getLatest as jest.Mock).mockResolvedValue(null);

  render(<GoalWizardModal visible onClose={jest.fn()} onComplete={jest.fn()} />);

  const loseOption = await screen.findByText('goalsManagement.goalWizard.goalType.lose');
  await act(async () => {
    fireEvent.click(loseOption);
  });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'goalsManagement.goalWizard.next' }));
  });

  await waitFor(() => expect(screen.getByLabelText(WEIGHT_LABEL)).toBeTruthy());
}

describe('GoalWizardModal target weight limits', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUnits = 'metric';
  });

  it('clamps target weight to metric bodyDisplayRange (30-300 kg) on type, increment, and decrement', async () => {
    const range = bodyDisplayRange('weight', 'metric');
    expect(range).toEqual({ min: 30, max: 300 });

    await openGoalWeightStep('metric', 75);

    const input = screen.getByLabelText(WEIGHT_LABEL);
    const nextButton = screen.getByRole('button', {
      name: 'goalsManagement.goalWizard.next',
    }) as HTMLButtonElement;

    fireEvent.change(input, { target: { value: '10' } });
    expect(screen.getByTestId('goal-weight-value').textContent).toBe('30');
    expect(nextButton.disabled).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: `- ${WEIGHT_LABEL}` }));
    expect(screen.getByTestId('goal-weight-value').textContent).toBe('30');

    fireEvent.change(input, { target: { value: '500' } });
    expect(screen.getByTestId('goal-weight-value').textContent).toBe('300');
    expect(nextButton.disabled).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: `+ ${WEIGHT_LABEL}` }));
    expect(screen.getByTestId('goal-weight-value').textContent).toBe('300');
  });

  it('clamps target weight to imperial bodyDisplayRange (67-661 lbs) on type, increment, and decrement', async () => {
    const range = bodyDisplayRange('weight', 'imperial');
    expect(range).toEqual({ min: 67, max: 661 });

    await openGoalWeightStep('imperial', 75);

    const input = screen.getByLabelText(WEIGHT_LABEL);
    const nextButton = screen.getByRole('button', {
      name: 'goalsManagement.goalWizard.next',
    }) as HTMLButtonElement;

    fireEvent.change(input, { target: { value: '20' } });
    expect(screen.getByTestId('goal-weight-value').textContent).toBe('67');
    expect(nextButton.disabled).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: `- ${WEIGHT_LABEL}` }));
    expect(screen.getByTestId('goal-weight-value').textContent).toBe('67');

    fireEvent.change(input, { target: { value: '900' } });
    expect(screen.getByTestId('goal-weight-value').textContent).toBe('661');
    expect(nextButton.disabled).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: `+ ${WEIGHT_LABEL}` }));
    expect(screen.getByTestId('goal-weight-value').textContent).toBe('661');
  });
});
