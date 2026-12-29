import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { NutritionGoalsBody, type NutritionGoals } from '@/components/NutritionGoalsBody';
import { UserMetricService } from '@/database/services/UserMetricService';
import { bodyDisplayRange } from '@/utils/bodyLimits';
import { resolveDynamicGoalPreview } from '@/utils/dynamicNutritionTarget';
import {
  bmiFromWeightAndHeightM,
  calculateMacros,
  calculateNutritionPlan,
  eatingPhaseToWeightGoal,
  fiberFromCalories,
} from '@/utils/nutritionCalculator';
import { displayToKg } from '@/utils/unitConversion';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US', resolvedLanguage: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
let mockUnits: 'metric' | 'imperial' = 'metric';
const settingsByUnits = {
  metric: { units: 'metric' as const, disableMinimumCalories: false, useBfForCalculations: false },
  imperial: {
    units: 'imperial' as const,
    disableMinimumCalories: false,
    useBfForCalculations: false,
  },
};
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => settingsByUnits[mockUnits],
}));
jest.mock('@/hooks/useEnergyUnit', () => {
  const value = {
    formatEnergy: (v: number) => String(Math.round(v)),
    formatEnergyWithUnit: (v: number) => `${Math.round(v)} kcal`,
    unitLabel: 'kcal',
    toDisplay: (v: number) => v,
    kcalAfterEdit: (_stored: number, typed: number) => typed,
  };
  return { useEnergyUnit: () => value };
});
jest.mock('@/hooks/useFormatAppNumber', () => {
  const value = {
    formatInteger: (v: number) => String(Math.round(v)),
    formatDecimal: (v: number) => String(v),
    formatRoundedDecimal: (v: number) => String(v),
  };
  return { useFormatAppNumber: () => value };
});
const mockUserRow = {
  getAge: () => 30,
  gender: 'male',
  activityLevel: 3,
  fitnessGoal: 'general',
  liftingExperience: 'intermediate',
};
let mockUserState: typeof mockUserRow | null = mockUserRow;
jest.mock('@/hooks/useUser', () => ({
  useUser: () => ({ user: mockUserState }),
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatest: jest.fn() },
}));
jest.mock('@/utils/dynamicNutritionTarget', () => ({
  resolveDynamicGoalPreview: jest.fn(),
  resolveGoalTrajectoryCalories: jest.fn(() => 2000),
}));

jest.mock('@/components/theme/MacrosPizzaChart', () => ({ MacrosPizzaChart: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/HealthDisclaimer', () => ({ HealthDisclaimer: () => null }));
jest.mock('@/components/health/CalculationSourcesLink', () => ({
  CalculationSourcesLink: () => null,
}));
jest.mock('@/components/nutrition/PastTdeeWindowNote', () => ({ PastTdeeWindowNote: () => null }));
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
jest.mock('platework/src/components/SegmentedControl', () => ({
  SegmentedControl: ({
    options,
    onValueChange,
  }: {
    options: { label: string; value: string }[];
    onValueChange: (value: string) => void;
  }) => (
    <div>
      {options.map((option) => (
        <button key={option.value} onClick={() => onValueChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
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
      <span>{label}</span>
      <span data-testid={`stepper-value-${label}`}>{value}</span>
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

const mockGetLatest = UserMetricService.getLatest as jest.Mock;
const mockResolveDynamicGoalPreview = resolveDynamicGoalPreview as jest.Mock;

const baseGoals = {
  totalCalories: 2500,
  protein: 150,
  carbs: 300,
  fats: 80,
  fiber: 30,
  eatingPhase: 'maintain' as const,
  targetMode: 'manual' as const,
  targetWeight: null,
  targetBodyFat: null,
  targetBMI: null,
  targetFFMI: null,
};

function metric(value: number, unit: string) {
  return { getDecrypted: () => Promise.resolve({ value, unit }) };
}

function mockMetrics({ weightKg = null as number | null } = {}) {
  mockGetLatest.mockImplementation((type: string) => {
    if (type === 'height') {
      return Promise.resolve(metric(180, 'cm'));
    }
    if (type === 'weight' && weightKg != null) {
      return Promise.resolve(metric(weightKg, 'kg'));
    }
    return Promise.resolve(null);
  });
}

async function flushPromises() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function lastGoals(onFormChange: jest.Mock): NutritionGoals {
  return onFormChange.mock.lastCall[0] as NutritionGoals;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUnits = 'metric';
  mockUserState = mockUserRow;
  mockMetrics();
  mockResolveDynamicGoalPreview.mockResolvedValue(null);
});

describe('NutritionGoalsBody', () => {
  it('does not ask for body data when weight and height exist without a user row', async () => {
    mockUserState = null;
    mockMetrics({ weightKg: 80 });
    render(
      <NutritionGoalsBody
        initialGoals={{
          ...baseGoals,
          totalCalories: 0,
          protein: 0,
          carbs: 0,
          fats: 0,
          fiber: 0,
          targetMode: 'daily',
          isDynamic: true,
          targetWeight: 70,
          targetDate: Date.now() + 60 * 86400000,
        }}
        onSave={jest.fn()}
      />
    );

    await flushPromises();
    expect(screen.queryByText('nutritionGoals.dynamicNeedsBodyData')).toBeNull();
  });

  it('recalculates the plan and its macros when the eating phase changes while they are untouched', async () => {
    mockMetrics({ weightKg: 80 });
    const onFormChange = jest.fn();
    render(
      <NutritionGoalsBody
        initialGoals={baseGoals}
        onFormChange={onFormChange}
        showSaveButton={false}
      />
    );

    await screen.findByText('nutritionGoals.tdeeHint', { exact: false });
    fireEvent.click(screen.getByText('editFitnessDetails.cut'));

    const plan = calculateNutritionPlan({
      gender: 'male',
      weightKg: 80,
      heightCm: 180,
      age: 30,
      activityLevel: 3,
      weightGoal: eatingPhaseToWeightGoal('cut'),
      fitnessGoal: 'general',
      liftingExperience: 'intermediate',
      bodyFatPercent: undefined,
      disableMinimumCalories: false,
    });
    const macros = calculateMacros(plan.targetCalories, 'general', {
      weightKg: 80,
      bodyFatPercent: undefined,
      heightCm: 180,
      goalWeightKg: undefined,
      weightGoal: eatingPhaseToWeightGoal('cut'),
    });

    await waitFor(() => expect(lastGoals(onFormChange).eatingPhase).toBe('cut'));
    expect(lastGoals(onFormChange)).toMatchObject({
      totalCalories: plan.targetCalories,
      protein: Math.min(macros.protein, 400),
      carbs: Math.min(macros.carbs, 350),
      fats: Math.min(macros.fats, 150),
      fiber: Math.min(fiberFromCalories(plan.targetCalories), 80),
    });
  });

  it('keeps the user-edited macros when the eating phase changes afterwards', async () => {
    mockMetrics({ weightKg: 80 });
    const onFormChange = jest.fn();
    render(
      <NutritionGoalsBody
        initialGoals={baseGoals}
        onFormChange={onFormChange}
        showSaveButton={false}
      />
    );

    await screen.findByText('nutritionGoals.tdeeHint', { exact: false });
    fireEvent.click(screen.getByText('+ nutritionGoals.protein'));
    fireEvent.click(screen.getByText('editFitnessDetails.cut'));

    await waitFor(() => expect(lastGoals(onFormChange).eatingPhase).toBe('cut'));
    expect(lastGoals(onFormChange)).toMatchObject({
      eatingPhase: 'cut',
      protein: 151,
      carbs: 300,
      fats: 80,
      fiber: 30,
    });
  });

  it('fills an empty target weight with 75 kg in daily mode when there is no weigh-in', async () => {
    const onFormChange = jest.fn();
    render(
      <NutritionGoalsBody
        initialGoals={{ ...baseGoals, targetMode: 'daily', isDynamic: true }}
        onFormChange={onFormChange}
        showSaveButton={false}
      />
    );

    await waitFor(() => expect(lastGoals(onFormChange).targetWeight).toBe(75));
  });

  it('replaces the placeholder target weight with the latest weigh-in in daily mode', async () => {
    mockMetrics({ weightKg: 82 });
    const onFormChange = jest.fn();
    render(
      <NutritionGoalsBody
        initialGoals={{ ...baseGoals, targetMode: 'daily', isDynamic: true }}
        onFormChange={onFormChange}
        showSaveButton={false}
      />
    );

    await waitFor(() => expect(lastGoals(onFormChange).targetWeight).toBe(82));
  });

  it('sets the target BMI from the target weight once the height is known', async () => {
    const onFormChange = jest.fn();
    render(
      <NutritionGoalsBody
        initialGoals={{ ...baseGoals, targetWeight: 70, targetBMI: 20 }}
        onFormChange={onFormChange}
        showSaveButton={false}
      />
    );

    await waitFor(() =>
      expect(lastGoals(onFormChange).targetBMI).toBeCloseTo(bmiFromWeightAndHeightM(70, 1.8), 5)
    );
  });

  it('leaves the target BMI empty when it was never set', async () => {
    const onFormChange = jest.fn();
    render(
      <NutritionGoalsBody
        initialGoals={{ ...baseGoals, targetWeight: 70, targetBMI: null }}
        onFormChange={onFormChange}
        showSaveButton={false}
      />
    );

    await flushPromises();
    expect(mockGetLatest).toHaveBeenCalledWith('height');
    expect(lastGoals(onFormChange).targetBMI).toBeNull();
  });

  it('steps the calories up by 12 and opens the calorie field with the new total', async () => {
    const onFormChange = jest.fn();
    render(
      <NutritionGoalsBody
        initialGoals={baseGoals}
        onFormChange={onFormChange}
        showSaveButton={false}
      />
    );

    fireEvent.click(screen.getAllByRole('button', { name: 'common.a11y.increase' })[0]);
    await waitFor(() => expect(lastGoals(onFormChange).totalCalories).toBe(2512));

    const calorieValue = screen.getByText('2512');
    fireEvent.pointerDown(calorieValue, { pointerType: 'mouse', button: 0 });
    fireEvent.pointerUp(calorieValue, { pointerType: 'mouse', button: 0 });
    fireEvent.click(calorieValue);
    expect(await screen.findByDisplayValue('2512')).toBeTruthy();
  });

  it('reports the dynamic preview in daily mode and drops it in manual mode', async () => {
    mockMetrics({ weightKg: 80 });
    mockResolveDynamicGoalPreview.mockResolvedValue({
      totalCalories: 1900,
      protein: 140,
      carbs: 200,
      fats: 60,
      fiber: 25,
      tdee: 2300,
    });
    const onFormChange = jest.fn();
    const targetDate = Date.now() + 60 * 24 * 60 * 60 * 1000;
    render(
      <NutritionGoalsBody
        initialGoals={{
          ...baseGoals,
          targetMode: 'daily',
          isDynamic: true,
          targetWeight: 70,
          targetDate,
        }}
        onFormChange={onFormChange}
        showSaveButton={false}
      />
    );

    await waitFor(() => expect(lastGoals(onFormChange).totalCalories).toBe(1900));

    fireEvent.click(screen.getByText('nutritionGoals.modeOptions.manual'));
    await waitFor(() => expect(lastGoals(onFormChange).totalCalories).toBe(2500));
    expect(lastGoals(onFormChange).targetMode).toBe('manual');
  });
  it('withholds the previous daily preview while recalculating after an input change', async () => {
    mockMetrics({ weightKg: 80 });
    const firstPreview = {
      totalCalories: 1900,
      protein: 140,
      carbs: 200,
      fats: 60,
      fiber: 25,
      tdee: 2300,
    };
    let resolveNext!: (value: typeof firstPreview) => void;
    mockResolveDynamicGoalPreview.mockResolvedValueOnce(firstPreview).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveNext = resolve;
        })
    );
    const onFormChange = jest.fn();
    render(
      <NutritionGoalsBody
        initialGoals={{
          ...baseGoals,
          targetMode: 'daily',
          isDynamic: true,
          targetWeight: 70,
          targetDate: Date.now() + 60 * 86400000,
        }}
        onFormChange={onFormChange}
        showSaveButton={false}
      />
    );
    await waitFor(() => expect(lastGoals(onFormChange)?.totalCalories).toBe(1900));
    fireEvent.click(screen.getByText('editFitnessDetails.cut'));
    await waitFor(() => expect(onFormChange).toHaveBeenLastCalledWith(null));
    await act(async () => resolveNext({ ...firstPreview, totalCalories: 1700 }));
    await waitFor(() => expect(lastGoals(onFormChange)?.totalCalories).toBe(1700));
  });
  it('asks for the missing body data instead of offering a retry that cannot work', async () => {
    render(
      <NutritionGoalsBody
        initialGoals={{
          ...baseGoals,
          totalCalories: 0,
          protein: 0,
          carbs: 0,
          fats: 0,
          fiber: 0,
          targetMode: 'daily',
          isDynamic: true,
          targetWeight: 70,
          targetDate: Date.now() + 60 * 86400000,
        }}
        onSave={jest.fn()}
      />
    );

    await screen.findByText('nutritionGoals.dynamicNeedsBodyData');
    expect(screen.queryByText('snackbar.retry')).toBeNull();
    expect(
      (screen.getByRole('button', { name: 'nutritionGoals.saveGoals' }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });
  it('lets the user retry a failed daily preview before saving', async () => {
    mockMetrics({ weightKg: 80 });
    mockResolveDynamicGoalPreview
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({
        totalCalories: 1900,
        protein: 140,
        carbs: 200,
        fats: 60,
        fiber: 25,
        tdee: 2300,
      });
    const onSave = jest.fn();
    render(
      <NutritionGoalsBody
        initialGoals={{
          ...baseGoals,
          targetMode: 'daily',
          isDynamic: true,
          targetWeight: 70,
          targetDate: Date.now() + 60 * 86400000,
        }}
        onSave={onSave}
      />
    );
    await screen.findByText('common.error');
    expect(
      (screen.getByRole('button', { name: 'nutritionGoals.saveGoals' }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    fireEvent.click(screen.getByText('snackbar.retry'));
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: 'nutritionGoals.saveGoals' }) as HTMLButtonElement)
          .disabled
      ).toBe(false)
    );
    fireEvent.click(screen.getByRole('button', { name: 'nutritionGoals.saveGoals' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ totalCalories: 1900 }));
  });

  it('clamps target weight to metric bodyDisplayRange (30-300 kg) and target body fat to 5-60%', async () => {
    expect(bodyDisplayRange('weight', 'metric')).toEqual({ min: 30, max: 300 });
    expect(bodyDisplayRange('bodyFat', 'metric')).toEqual({ min: 5, max: 60 });

    const onFormChange = jest.fn();
    render(
      <NutritionGoalsBody
        initialGoals={{ ...baseGoals, targetWeight: 299, targetBodyFat: 59 }}
        onFormChange={onFormChange}
        showSaveButton={false}
      />
    );

    await flushPromises();

    const weightValue = () => screen.getByTestId('stepper-value-nutritionGoals.targetWeight');
    const weightInput = screen.getByLabelText('nutritionGoals.targetWeight');
    fireEvent.click(screen.getByText('+ nutritionGoals.targetWeight'));
    expect(weightValue().textContent).toBe('300');
    fireEvent.click(screen.getByText('+ nutritionGoals.targetWeight'));
    expect(weightValue().textContent).toBe('300');
    await waitFor(() => expect(lastGoals(onFormChange).targetWeight).toBe(300));

    fireEvent.change(weightInput, { target: { value: '500' } });
    expect(weightValue().textContent).toBe('300');

    fireEvent.change(weightInput, { target: { value: '10' } });
    expect(weightValue().textContent).toBe('30');
    fireEvent.click(screen.getByText('- nutritionGoals.targetWeight'));
    expect(weightValue().textContent).toBe('30');
    await waitFor(() => expect(lastGoals(onFormChange).targetWeight).toBe(30));

    const bodyFatValue = () => screen.getByTestId('stepper-value-nutritionGoals.targetBodyFat');
    const bodyFatInput = screen.getByLabelText('nutritionGoals.targetBodyFat');
    fireEvent.click(screen.getByText('+ nutritionGoals.targetBodyFat'));
    expect(bodyFatValue().textContent).toBe('60');
    fireEvent.click(screen.getByText('+ nutritionGoals.targetBodyFat'));
    expect(bodyFatValue().textContent).toBe('60');
    await waitFor(() => expect(lastGoals(onFormChange).targetBodyFat).toBe(60));

    fireEvent.change(bodyFatInput, { target: { value: '80' } });
    expect(bodyFatValue().textContent).toBe('60');

    fireEvent.change(bodyFatInput, { target: { value: '2' } });
    expect(bodyFatValue().textContent).toBe('5');
    fireEvent.click(screen.getByText('- nutritionGoals.targetBodyFat'));
    expect(bodyFatValue().textContent).toBe('5');
    await waitFor(() => expect(lastGoals(onFormChange).targetBodyFat).toBe(5));
  });

  it('clamps target weight to imperial bodyDisplayRange (67-661 lbs)', async () => {
    mockUnits = 'imperial';
    expect(bodyDisplayRange('weight', 'imperial')).toEqual({ min: 67, max: 661 });

    const onFormChange = jest.fn();
    render(
      <NutritionGoalsBody
        initialGoals={{ ...baseGoals, targetWeight: displayToKg(660, 'imperial') }}
        onFormChange={onFormChange}
        showSaveButton={false}
      />
    );

    await flushPromises();

    const weightValue = () => screen.getByTestId('stepper-value-nutritionGoals.targetWeight');
    const weightInput = screen.getByLabelText('nutritionGoals.targetWeight');
    fireEvent.click(screen.getByText('+ nutritionGoals.targetWeight'));
    expect(weightValue().textContent).toBe('661');
    fireEvent.click(screen.getByText('+ nutritionGoals.targetWeight'));
    expect(weightValue().textContent).toBe('661');
    await waitFor(() =>
      expect(lastGoals(onFormChange).targetWeight).toBeCloseTo(displayToKg(661, 'imperial'), 4)
    );

    fireEvent.change(weightInput, { target: { value: '900' } });
    expect(weightValue().textContent).toBe('661');

    fireEvent.change(weightInput, { target: { value: '20' } });
    expect(weightValue().textContent).toBe('67');
    fireEvent.click(screen.getByText('- nutritionGoals.targetWeight'));
    expect(weightValue().textContent).toBe('67');
    await waitFor(() =>
      expect(lastGoals(onFormChange).targetWeight).toBeCloseTo(displayToKg(67, 'imperial'), 4)
    );
  });
});
