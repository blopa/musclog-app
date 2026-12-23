import type { Meta, StoryObj } from '@storybook/react-native';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import {
  bodyBounds,
  catalogue,
  FACE_NAMES,
  LAYER_IDS,
  PART_REFS,
  POSE_NAMES,
  posesUsingPart,
  posesWearingFace,
  viewBoxAround,
} from '@/.rnstorybook/loggy/catalogue';
import { LoggyComposed, LoggyNodes, paintFor } from '@/.rnstorybook/loggy/LoggyComposed';
import { useLoggyColors } from '@/components/loggy/useLoggyColors';
import { LoggyPose, type LoggyPoseName } from '@/components/LoggyPose';
import { loggyColorsForTheme } from '@/constants/loggyTheme';
import { THEME_IDS } from '@/constants/settings';
import { ThemeScope } from '@/context/ThemeContext';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const ALL = 'all';
const BODY_LAYERS = new Set(['body', 'log', 'leaf', 'sweatband', 'face']);
const EVERYTHING_BUT_THE_BODY = LAYER_IDS.filter((id) => !BODY_LAYERS.has(id));
const PART_IDS = [...new Set(PART_REFS.map((ref) => ref.split('/')[0]))];

function Caption({ title, note }: { title: string; note?: string }) {
  return (
    <View className="items-center" style={{ maxWidth: 160 }}>
      <Text className="text-center text-sm font-semibold text-text-primary">{title}</Text>
      {note ? <Text className="text-center text-xs text-text-secondary">{note}</Text> : null}
    </View>
  );
}

function Cell({ children, title, note }: { children: ReactNode; title: string; note?: string }) {
  const theme = useTheme();

  return (
    <View
      className="items-center gap-2 rounded-card p-3"
      style={{ backgroundColor: theme.colors.background.card }}
    >
      {children}
      <Caption title={title} note={note} />
    </View>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <View className="flex-row flex-wrap items-start gap-3">{children}</View>;
}

function Heading({ children }: { children: ReactNode }) {
  return <Text className="mb-2 mt-4 text-lg font-bold text-text-primary">{children}</Text>;
}

type PosesProps = { height: number; animated: boolean };

function Poses({ height, animated }: PosesProps) {
  return (
    <Grid>
      {POSE_NAMES.map((pose) => (
        <Cell key={pose} title={pose} note={`${catalogue.poses[pose].face} face`}>
          <LoggyPose pose={pose} height={height} animated={animated} visible />
        </Cell>
      ))}
    </Grid>
  );
}

type ByThemeProps = { poses: LoggyPoseName[]; height: number; animated: boolean };

function ByTheme({ poses, height, animated }: ByThemeProps) {
  return (
    <View className="gap-3">
      {THEME_IDS.map((themeId) => (
        <View
          key={themeId}
          className="gap-2 rounded-card p-3"
          style={{ backgroundColor: THEMES[themeId].colors.background.primary }}
        >
          <ThemeScope themeId={themeId}>
            <Text className="text-sm font-semibold text-text-primary">{themeId}</Text>
            <View className="flex-row flex-wrap items-end gap-4">
              {poses.map((pose) => (
                <LoggyPose key={pose} pose={pose} height={height} animated={animated} visible />
              ))}
            </View>
          </ThemeScope>
        </View>
      ))}
    </View>
  );
}

type FacesProps = { pose: LoggyPoseName; height: number };

function Faces({ pose, height }: FacesProps) {
  const colors = useLoggyColors();
  const box = bodyBounds(pose);
  const viewBox = box ? viewBoxAround(box) : catalogue.poses[pose].viewBox;

  return (
    <Grid>
      {FACE_NAMES.map((face) => {
        const own = posesWearingFace(face);

        return (
          <Cell
            key={face}
            title={face}
            note={own.length ? `own face of ${own.join(', ')}` : 'alternate face'}
          >
            <LoggyComposed
              pose={pose}
              face={face}
              hidden={EVERYTHING_BUT_THE_BODY}
              viewBox={viewBox}
              colors={colors}
              height={height}
            />
          </Cell>
        );
      })}
    </Grid>
  );
}

type PartsProps = { part: string; height: number };

function Parts({ part, height }: PartsProps) {
  const colors = useLoggyColors();
  const ids = part === ALL ? PART_IDS : [part];

  return (
    <View>
      {ids.map((id) => (
        <View key={id}>
          <Heading>{id}</Heading>
          <Grid>
            {PART_REFS.filter((ref) => ref.startsWith(`${id}/`)).map((ref) => {
              const users = posesUsingPart(ref);

              return (
                <Cell
                  key={ref}
                  title={ref.slice(id.length + 1)}
                  note={users.length ? `used by ${users.join(', ')}` : 'not used by any pose yet'}
                >
                  <LoggyNodes
                    nodes={[catalogue.parts[ref]]}
                    viewBox={viewBoxAround(catalogue.bounds[ref])}
                    height={height}
                    colors={colors}
                  />
                </Cell>
              );
            })}
          </Grid>
        </View>
      ))}
    </View>
  );
}

function Swatch({ color, label }: { color: string; label?: string }) {
  return (
    <View className="items-center gap-1">
      <View
        className="rounded-control"
        style={{
          width: 40,
          height: 40,
          backgroundColor: color,
          borderWidth: 1,
          borderColor: '#0003',
        }}
      />
      {label ? <Text className="text-xs text-text-secondary">{label}</Text> : null}
    </View>
  );
}

function Palette() {
  const colors = useLoggyColors();

  return (
    <View className="gap-6">
      <View className="gap-2">
        <Heading>Palette (palette.css)</Heading>
        {catalogue.palette.map(({ cls, note }) => {
          const paint = paintFor(cls, colors);

          return (
            <View key={cls} className="flex-row items-center gap-3">
              <Swatch color={paint.fill ?? 'transparent'} />
              <View className="flex-1">
                <Text className="text-sm font-semibold text-text-primary">
                  {cls} {paint.fill}
                  {paint.stroke ? `, outline ${paint.stroke}` : ''}
                </Text>
                <Text className="text-xs text-text-secondary">{note}</Text>
              </View>
            </View>
          );
        })}
      </View>
      <View className="gap-2">
        <Heading>Greens by theme (constants/loggyTheme.js)</Heading>
        {THEME_IDS.map((themeId) => {
          const greens = loggyColorsForTheme(themeId);

          return (
            <View key={themeId} className="flex-row items-center gap-3">
              <Text className="w-40 text-sm font-semibold text-text-primary">{themeId}</Text>
              <Swatch color={greens.body} label="body" />
              <Swatch color={greens.shade} label="shade" />
              <Swatch color={greens.deep} label="deep" />
            </View>
          );
        })}
      </View>
    </View>
  );
}

const meta = { title: 'Loggy/Catalogue' } satisfies Meta;

export default meta;

export const AllPoses: StoryObj<PosesProps> = {
  name: 'Poses',
  args: { height: 160, animated: true },
  argTypes: {
    height: { control: { type: 'range', min: 80, max: 360, step: 10 } },
    animated: { control: 'boolean' },
  },
  render: (args) => <Poses {...args} />,
};

export const PosesByTheme: StoryObj<ByThemeProps> = {
  name: 'Every theme',
  args: { poses: ['wave', 'lifting', 'salad'], height: 110, animated: false },
  argTypes: {
    poses: { control: 'multi-select', options: POSE_NAMES },
    height: { control: { type: 'range', min: 60, max: 240, step: 10 } },
    animated: { control: 'boolean' },
  },
  render: (args) => <ByTheme {...args} />,
};

export const EveryFace: StoryObj<FacesProps> = {
  name: 'Faces',
  args: { pose: 'default', height: 140 },
  argTypes: {
    pose: { control: 'select', options: POSE_NAMES },
    height: { control: { type: 'range', min: 80, max: 300, step: 10 } },
  },
  render: (args) => <Faces {...args} />,
};

export const EveryPart: StoryObj<PartsProps> = {
  name: 'Parts',
  args: { part: ALL, height: 120 },
  argTypes: {
    part: { control: 'select', options: [ALL, ...PART_IDS] },
    height: { control: { type: 'range', min: 60, max: 300, step: 10 } },
  },
  render: (args) => <Parts {...args} />,
};

export const PaletteAndThemes: StoryObj = {
  name: 'Palette',
  render: (_args) => <Palette />,
};
