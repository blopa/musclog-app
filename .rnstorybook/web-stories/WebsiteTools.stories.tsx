import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { action } from 'storybook/actions';

import { WebsiteStoryScope } from '@/.rnstorybook/fixtures/website/WebsiteStoryScope';
import { GymFields } from '@/components/website/tools/GymFields';
import {
  ChoiceField,
  NumberField,
  ResultStat,
  ToolNotice,
  ToolPanel,
  UnitsField,
} from '@/components/website/tools/ToolFields';
import { ToolLayout } from '@/components/website/tools/ToolLayout';
import { useToolGym } from '@/components/website/tools/useToolState';
import type { Units } from '@/constants/settings';

const meta = {
  title: 'Website/Tool fields',
  decorators: [
    (Story) => (
      <WebsiteStoryScope>
        <Story />
      </WebsiteStoryScope>
    ),
  ],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const PanelExample: Story = {
  name: 'Tool panel',
  render: (_args) => (
    <ToolPanel title="Warm-up calculator">
      <p>Enter the working weight and review the recommended warm-up sets.</p>
    </ToolPanel>
  ),
};

function NumberFieldExample({ invalid = false }: { invalid?: boolean }) {
  const [value, setValue] = useState(invalid ? 'abc' : '72.5');
  return (
    <NumberField
      id="sample-weight"
      label="Working weight"
      value={value}
      suffix="kg"
      hint="Enter the planned weight per set"
      invalid={!Number.isFinite(Number(value)) || value === ''}
      onChange={(next) => {
        setValue(next);
        action('Weight changed')(next);
      }}
    />
  );
}

export const NumberFieldValid: Story = {
  name: 'Number field / editable',
  render: (_args) => <NumberFieldExample />,
};
export const NumberFieldInvalid: Story = {
  name: 'Number field / invalid',
  render: (_args) => <NumberFieldExample invalid />,
};

function ChoiceExample() {
  const [value, setValue] = useState('strength');
  return (
    <ChoiceField
      label="Training focus"
      options={[
        { value: 'strength', label: 'Strength' },
        { value: 'hypertrophy', label: 'Hypertrophy' },
        { value: 'endurance', label: 'Muscular endurance' },
      ]}
      value={value}
      onChange={(next) => {
        setValue(next);
        action('Training focus changed')(next);
      }}
    />
  );
}

export const ChoiceFieldExample: Story = {
  name: 'Choice field / selectable options',
  render: (_args) => <ChoiceExample />,
};

function UnitsExample() {
  const [units, setUnits] = useState<Units>('metric');
  return (
    <UnitsField
      units={units}
      onChange={(next) => {
        setUnits(next);
        action('Units changed')(next);
      }}
    />
  );
}

export const UnitsFieldExample: Story = {
  name: 'Units field',
  render: (_args) => <UnitsExample />,
};

export const ResultStatNormal: Story = {
  name: 'Result stat / ordinary',
  render: (_args) => (
    <ResultStat label="Working weight" value="65 kg" note="A starting point for the next set" />
  ),
};
export const ResultStatEmphasized: Story = {
  name: 'Result stat / emphasized',
  render: (_args) => (
    <ResultStat
      label="Estimated one-rep max"
      value="104.2 kg"
      note="Based on a recent set of eight reps"
      emphasis
    />
  ),
};

export const ToolNoticeInfo: Story = {
  name: 'Notice / information',
  render: (_args) => (
    <ToolNotice>These calculations run in your browser and do not send data anywhere.</ToolNotice>
  ),
};
export const ToolNoticeWarning: Story = {
  name: 'Notice / warning',
  render: (_args) => (
    <ToolNotice tone="warning">
      Enter a positive weight and check the number of available plates.
    </ToolNotice>
  ),
};

function GymExample({ units }: { units: Units }) {
  const gymState = useToolGym(units);
  return <GymFields gymState={gymState} units={units} />;
}

export const GymFieldsMetric: Story = {
  name: 'Gym equipment / metric',
  render: (_args) => <GymExample units="metric" />,
};
export const GymFieldsImperial: Story = {
  name: 'Gym equipment / imperial',
  render: (_args) => <GymExample units="imperial" />,
};

export const ToolLayoutExample: Story = {
  name: 'Tool layout / information and result',
  render: (_args) => (
    <ToolLayout
      routeKey="toolOneRepMax"
      title="One-rep max calculator"
      intro="Estimate a one-rep max from the weight and number of reps you performed."
      related={['plateCalculator', 'warmUpCalculator']}
      sections={[
        {
          title: 'How to read the result',
          body: ['The estimate is a starting point for planning, not a prescription.'],
        },
      ]}
    >
      <div className="grid gap-4">
        <ToolPanel title="Inputs">
          <NumberFieldExample />
          <div className="mt-4">
            <UnitsExample />
          </div>
        </ToolPanel>
        <ResultStat label="Estimated one-rep max" value="104.2 kg" emphasis />
      </div>
    </ToolLayout>
  ),
};
