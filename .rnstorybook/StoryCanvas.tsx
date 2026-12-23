import { createInstance } from 'i18next';
import { colorScheme } from 'nativewind';
import { type ReactElement, type ReactNode, useEffect, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { MemphisBackground } from '@/components/skin/MemphisBackground';
import { Switch } from '@/components/theme/Switch';
import { THEME_IDS, type ThemeId } from '@/constants/settings';
import { ThemeScope } from '@/context/ThemeContext';
import { useTheme, useThemeMode } from '@/hooks/useTheme';
import common from '@/lang/locales/en-us/common.json';
import cycle from '@/lang/locales/en-us/cycle.json';
import food from '@/lang/locales/en-us/food.json';
import foodSearch from '@/lang/locales/en-us/foodSearch.json';
import nutrition from '@/lang/locales/en-us/nutrition.json';
import portionSizes from '@/lang/locales/en-us/portionSizes.json';
import workoutSession from '@/lang/locales/en-us/workoutSession.json';
import workoutSummary from '@/lang/locales/en-us/workoutSummary.json';

import { useDeviceChoice } from './deviceChoice';
import { DeviceFrame, SUPPORTS_DEVICE_FRAME } from './DeviceFrame';
import { DevicePicker } from './DevicePicker';
import { useFrameState } from './frameBridge';
import { deviceSize, type FrameState, isStoryFrame, serializableArgs } from './storyFrame';

const i18n = createInstance();
void i18n.init({
  lng: 'en-US',
  fallbackLng: 'en-US',
  resources: {
    'en-US': {
      translation: {
        ...common,
        ...cycle,
        ...food,
        ...foodSearch,
        ...nutrition,
        ...portionSizes,
        ...workoutSummary,
        ...workoutSession,
      },
    },
  },
  interpolation: { escapeValue: false },
  initAsync: false,
});

function CanvasBody({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const mode = useThemeMode();
  useEffect(() => {
    colorScheme.set(mode);
    return () => colorScheme.set('system');
  }, [mode]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background.primary }}>
      <MemphisBackground repeat />
      <ScrollView contentContainerStyle={{ padding: 16, flexGrow: 1 }}>{children}</ScrollView>
    </View>
  );
}

type StoryArgs = Record<string, unknown>;

type StoryCanvasProps = {
  storyId: string;
  args: StoryArgs;
  renderStory: (args?: StoryArgs) => ReactElement;
};

const DEFAULT_THEME_ID: ThemeId = 'kinetic-scope';

const STANDALONE_FRAME_STATE: FrameState = {
  themeId: DEFAULT_THEME_ID,
  plated: true,
  background: true,
  args: {},
};

function themeIdFrom(value: string): ThemeId {
  return THEME_IDS.find((candidate) => candidate === value) ?? DEFAULT_THEME_ID;
}

function FramedStory({ renderStory }: Pick<StoryCanvasProps, 'renderStory'>) {
  const frame = useFrameState(STANDALONE_FRAME_STATE);
  if (!frame) {
    return null;
  }

  return (
    <ThemeScope
      themeId={themeIdFrom(frame.themeId)}
      isPlated={frame.plated}
      hasBackground={frame.background}
    >
      <CanvasBody>{renderStory(frame.args)}</CanvasBody>
    </ThemeScope>
  );
}

const SIDE_CONTROLS_WIDTH = 240;

type CanvasControlsProps = {
  themeId: ThemeId;
  onNextTheme: () => void;
  plated: boolean;
  onPlatedChange: (value: boolean) => void;
  background: boolean;
  onBackgroundChange: (value: boolean) => void;
};

function CanvasControls({
  themeId,
  onNextTheme,
  plated,
  onPlatedChange,
  background,
  onBackgroundChange,
}: CanvasControlsProps) {
  return (
    <View style={{ gap: 8 }}>
      <Text className="text-sm font-bold text-text-primary">Story preview</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next Musclog theme"
        onPress={onNextTheme}
      >
        <Text className="text-sm text-text-primary">{themeId} ›</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text className="text-sm text-text-primary">Plated</Text>
          <Switch
            value={plated}
            onValueChange={onPlatedChange}
            accessibilityLabel="Preview Plated"
          />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text className="text-sm text-text-primary">Background</Text>
          <Switch
            value={background}
            onValueChange={onBackgroundChange}
            accessibilityLabel="Preview background"
          />
        </View>
      </View>
      {SUPPORTS_DEVICE_FRAME ? <DevicePicker /> : null}
    </View>
  );
}

function CatalogueStory({ storyId, args, renderStory }: StoryCanvasProps) {
  const [themeId, setThemeId] = useState<ThemeId>(DEFAULT_THEME_ID);
  const [plated, setPlated] = useState(true);
  const [background, setBackground] = useState(true);
  const choice = useDeviceChoice();
  const size = SUPPORTS_DEVICE_FRAME ? deviceSize(choice) : null;
  const currentIndex = THEME_IDS.indexOf(themeId);
  const nextTheme = () => setThemeId(THEME_IDS[(currentIndex + 1) % THEME_IDS.length]);
  const controls = (
    <CanvasControls
      themeId={themeId}
      onNextTheme={nextTheme}
      plated={plated}
      onPlatedChange={setPlated}
      background={background}
      onBackgroundChange={setBackground}
    />
  );

  return (
    <ThemeScope themeId={themeId} isPlated={plated} hasBackground={background}>
      <CanvasBody>
        {size ? (
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 24 }}
          >
            <View style={{ width: SIDE_CONTROLS_WIDTH }}>{controls}</View>
            <FrameInTheme
              storyId={storyId}
              width={size.width}
              height={size.height}
              state={{ themeId, plated, background, args: serializableArgs(args) }}
            />
          </View>
        ) : (
          <>
            <View style={{ marginBottom: 20 }}>{controls}</View>
            {renderStory()}
          </>
        )}
      </CanvasBody>
    </ThemeScope>
  );
}

function FrameInTheme({
  storyId,
  width,
  height,
  state,
}: {
  storyId: string;
  width: number;
  height: number;
  state: FrameState;
}) {
  const theme = useTheme();

  return (
    <DeviceFrame
      storyId={storyId}
      width={width}
      height={height}
      borderColor={theme.colors.border.default}
      state={state}
    />
  );
}

export function StoryCanvas(props: StoryCanvasProps) {
  return (
    <I18nextProvider i18n={i18n}>
      {isStoryFrame() ? (
        <FramedStory renderStory={props.renderStory} />
      ) : (
        <CatalogueStory {...props} />
      )}
    </I18nextProvider>
  );
}
