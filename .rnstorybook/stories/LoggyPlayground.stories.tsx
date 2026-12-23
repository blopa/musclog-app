import type { Meta, StoryObj } from '@storybook/react-native';

import { FACE_NAMES, LAYER_IDS, POSE_NAMES } from '@/.rnstorybook/loggy/catalogue';
import { LoggyComposed } from '@/.rnstorybook/loggy/LoggyComposed';
import { LOGGY_STAGES, LoggyStage, type LoggyStageName } from '@/.rnstorybook/loggy/LoggyStage';
import { useLoggyPlayhead } from '@/.rnstorybook/loggy/useLoggyPlayhead';
import { LOGGY_POSES } from '@/components/loggy/animated/loggyPoses';
import { useLoggyColors } from '@/components/loggy/useLoggyColors';
import type { LoggyPoseName } from '@/components/LoggyPose';
import { LOGGY_CLASSIC } from '@/constants/loggyTheme';

const OWN_FACE = 'own';
const SPEEDS = [0.1, 0.25, 0.5, 1, 1.5, 2, 3];

type LoggyPlaygroundProps = {
  pose: LoggyPoseName;
  face: string;
  hiddenLayers: string[];
  animated: boolean;
  playing: boolean;
  speed: number;
  progress: number;
  height: number;
  stage: LoggyStageName;
  customColors: boolean;
  bodyColor: string;
  shadeColor: string;
  deepColor: string;
};

function LoggyPlayground({
  pose,
  face,
  hiddenLayers,
  animated,
  playing,
  speed,
  progress,
  height,
  stage,
  customColors,
  bodyColor,
  shadeColor,
  deepColor,
}: LoggyPlaygroundProps) {
  const themed = useLoggyColors();
  const clock = useLoggyPlayhead(LOGGY_POSES[pose].animation.loopMs, { playing, speed, progress });
  const colors = customColors
    ? {
        body: bodyColor || themed.body,
        shade: shadeColor || themed.shade,
        deep: deepColor || themed.deep,
      }
    : themed;

  return (
    <LoggyStage stage={stage}>
      <LoggyComposed
        pose={pose}
        face={face === OWN_FACE ? undefined : face}
        hidden={hiddenLayers}
        colors={colors}
        height={height}
        clock={animated ? clock : undefined}
      />
    </LoggyStage>
  );
}

const meta = {
  title: 'Loggy/Playground',
  component: LoggyPlayground,
  args: {
    pose: 'wave',
    face: OWN_FACE,
    hiddenLayers: [],
    animated: true,
    playing: true,
    speed: 1,
    progress: 0,
    height: 320,
    stage: 'theme',
    customColors: false,
    bodyColor: LOGGY_CLASSIC.body,
    shadeColor: LOGGY_CLASSIC.shade,
    deepColor: LOGGY_CLASSIC.deep,
  },
  argTypes: {
    pose: { control: 'select', options: POSE_NAMES },
    face: {
      control: { type: 'select', labels: { [OWN_FACE]: "The pose's own face" } },
      options: [OWN_FACE, ...FACE_NAMES],
      description: 'Any of the faces in loggy-parts/faces, on any pose.',
    },
    hiddenLayers: {
      control: 'multi-select',
      options: LAYER_IDS,
      description: 'Layers to take away. A layer the pose does not stack is ignored.',
    },
    animated: { control: 'boolean' },
    playing: { control: 'boolean', if: { arg: 'animated' } },
    speed: {
      control: 'select',
      options: SPEEDS,
      if: { arg: 'playing' },
      description: 'Playback rate of the loop.',
    },
    progress: {
      control: { type: 'range', min: 0, max: 1, step: 0.01 },
      if: { arg: 'playing', truthy: false },
      description: 'Where in the loop a paused Loggy stands: 0 is the drawn pose.',
    },
    height: { control: { type: 'range', min: 120, max: 640, step: 10 } },
    stage: { control: 'select', options: [...LOGGY_STAGES] },
    customColors: {
      control: 'boolean',
      description: "Use these greens instead of the theme's (the Theme control is above).",
    },
    bodyColor: { control: 'color', if: { arg: 'customColors' } },
    shadeColor: { control: 'color', if: { arg: 'customColors' } },
    deepColor: { control: 'color', if: { arg: 'customColors' } },
  },
} satisfies Meta<typeof LoggyPlayground>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
