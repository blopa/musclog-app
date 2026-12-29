import { fireEvent, render, screen } from '@testing-library/react';
import { CheckRadioBox } from 'platework/src/components/CheckRadioBox';
import { Chip } from 'platework/src/components/Chip';
import NewNumericalInput from 'platework/src/components/NewNumericalInput';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { StepperInlineInput } from 'platework/src/components/StepperInlineInput';
import { StepperInput } from 'platework/src/components/StepperInput';
import { Switch } from 'platework/src/components/Switch';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { selectionHaptic, toggleHaptic } from '@/utils/feedbackHaptics';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/utils/feedbackHaptics', () => ({
  selectionHaptic: jest.fn(),
  toggleHaptic: jest.fn(),
}));

const mockedTheme = jest.mocked(useTheme);
const mockedSelection = jest.mocked(selectionHaptic);
const mockedToggle = jest.mocked(toggleHaptic);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

const segmentOptions = [
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
];

describe('control haptics on the flat skin', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedTheme.mockReturnValue(depth);
  });

  it('ticks once when a stepper changes the value', () => {
    const onIncrement = jest.fn();
    const onDecrement = jest.fn();
    render(
      <StepperInput label="Weight" value={60} onIncrement={onIncrement} onDecrement={onDecrement} />
    );
    fireEvent.click(screen.getByLabelText(/increase/i));
    fireEvent.click(screen.getByLabelText(/decrease/i));

    expect(onIncrement).toHaveBeenCalledTimes(1);
    expect(onDecrement).toHaveBeenCalledTimes(1);
    expect(mockedSelection).toHaveBeenCalledTimes(2);
  });

  it('ticks once per press on the inline stepper', () => {
    const onIncrement = jest.fn();
    const onDecrement = jest.fn();
    render(
      <StepperInlineInput
        label="Rest"
        value={90}
        onIncrement={onIncrement}
        onDecrement={onDecrement}
      />
    );
    fireEvent.click(screen.getByLabelText(/increase/i));

    expect(onIncrement).toHaveBeenCalledTimes(1);
    expect(mockedSelection).toHaveBeenCalledTimes(1);
  });

  it('ticks when the number input steps, but not when it is clamped at its minimum', () => {
    const onChange = jest.fn();
    const { rerender } = render(
      <NewNumericalInput label="Sets" value={0} min={0} onChange={onChange} />
    );
    fireEvent.click(screen.getByLabelText(/decrease/i));

    expect(onChange).toHaveBeenCalledWith(0);
    expect(mockedSelection).not.toHaveBeenCalled();

    rerender(<NewNumericalInput label="Sets" value={3} min={0} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText(/decrease/i));

    expect(onChange).toHaveBeenCalledWith(2);
    expect(mockedSelection).toHaveBeenCalledTimes(1);
  });

  it('ticks once when an unselected segment is pressed and never for the selected one', () => {
    const onValueChange = jest.fn();
    render(
      <SegmentedControl options={segmentOptions} value="week" onValueChange={onValueChange} />
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Week' }));

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(mockedSelection).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('radio', { name: 'Month' }));

    expect(onValueChange).toHaveBeenLastCalledWith('month');
    expect(mockedSelection).toHaveBeenCalledTimes(1);
  });

  it('ticks a selection chip press and nothing for a button chip or a disabled one', () => {
    const onPress = jest.fn();
    const { rerender } = render(<Chip label="Push" role="radio" onPress={onPress} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Push' }));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(mockedSelection).toHaveBeenCalledTimes(1);

    rerender(<Chip label="Push" role="button" onPress={onPress} />);
    fireEvent.click(screen.getByRole('button', { name: 'Push' }));

    expect(onPress).toHaveBeenCalledTimes(2);
    expect(mockedSelection).toHaveBeenCalledTimes(1);

    rerender(<Chip label="Push" role="checkbox" disabled onPress={onPress} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Push' }));

    expect(onPress).toHaveBeenCalledTimes(2);
    expect(mockedSelection).toHaveBeenCalledTimes(1);
  });

  it('ticks a checkbox from off to on and from on to off', () => {
    const onValueChange = jest.fn();
    const { rerender } = render(
      <CheckRadioBox label="Remind me" value={false} onValueChange={onValueChange} />
    );
    fireEvent.click(screen.getByRole('checkbox', { name: 'Remind me' }));

    expect(mockedToggle).toHaveBeenLastCalledWith(true);

    rerender(<CheckRadioBox label="Remind me" value onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Remind me' }));

    expect(mockedToggle).toHaveBeenLastCalledWith(false);
    expect(mockedToggle).toHaveBeenCalledTimes(2);
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });
});

describe('control haptics on the plated skin', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedTheme.mockReturnValue(retro);
  });

  it('ticks once when the plate-capable switch changes value', () => {
    const onValueChange = jest.fn();
    render(<Switch accessibilityLabel="Save" value={false} onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Save' }));

    expect(mockedToggle).toHaveBeenCalledTimes(1);
    expect(mockedToggle).toHaveBeenCalledWith(true);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});
