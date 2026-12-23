import { createInstance } from 'i18next';
import { colorScheme } from 'nativewind';
import { type ReactElement, type ReactNode, useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { MemphisBackground } from '@/components/skin/MemphisBackground';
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

import { DeviceFrame, SUPPORTS_DEVICE_FRAME } from './DeviceFrame';
import { useFrameState } from './frameBridge';
import { useRememberedPreviewChoice } from './previewChoice';
import {
  DEFAULT_PREVIEW_THEME_ID,
  deviceSize,
  type FrameState,
  isStoryFrame,
  previewChoiceFromArgs,
  serializableArgs,
  withoutPreviewArgs,
} from './storyFrame';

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

const DEFAULT_THEME_ID: ThemeId = DEFAULT_PREVIEW_THEME_ID;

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

function CatalogueStory({ storyId, args, renderStory }: StoryCanvasProps) {
  const choice = previewChoiceFromArgs(args);
  useRememberedPreviewChoice(storyId, choice);
  const size = SUPPORTS_DEVICE_FRAME ? deviceSize(choice) : null;
  const themeId = themeIdFrom(choice.themeId);

  return (
    <ThemeScope themeId={themeId} isPlated={choice.plated} hasBackground={choice.background}>
      <CanvasBody>
        {size ? (
          <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
            <FrameInTheme
              storyId={storyId}
              width={size.width}
              height={size.height}
              state={{
                themeId,
                plated: choice.plated,
                background: choice.background,
                args: serializableArgs(withoutPreviewArgs(args)),
              }}
            />
          </ScrollView>
        ) : (
          renderStory()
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
