import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { colorScheme } from 'nativewind';
import { MemphisBackground } from 'platework/src/skin/MemphisBackground';
import { type ReactElement, type ReactNode, useEffect, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { THEME_IDS, type ThemeId } from '@/constants/settings';
import { ChartTooltipProvider } from '@/context/ChartTooltipContext';
import { CoachPersonaProvider } from '@/context/CoachPersonaContext';
import { ConfettiInteractionsProvider } from '@/context/ConfettiInteractionsContext';
import { SnackbarProvider } from '@/context/SnackbarContext';
import { ThemeScope } from '@/context/ThemeContext';
import { UnreadChatProvider } from '@/context/UnreadChatContext';
import { useTheme, useThemeMode } from '@/hooks/useTheme';

import { DeviceFrame, SUPPORTS_DEVICE_FRAME } from './DeviceFrame';
import i18n from './fixtures/language';
import { CyclePreviewProvider } from './fixtures/trainingCycle';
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

function CanvasSurface({
  showBackground,
  children,
}: {
  showBackground: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const mode = useThemeMode();
  useEffect(() => {
    colorScheme.set(mode);
    return () => colorScheme.set('system');
  }, [mode]);

  return (
    <View
      testID="storybook-canvas"
      style={{ flex: 1, backgroundColor: theme.colors.background.primary }}
    >
      {showBackground ? <MemphisBackground repeat /> : null}
      <ScrollView contentContainerStyle={{ padding: 16, flexGrow: 1 }}>{children}</ScrollView>
    </View>
  );
}

function CanvasBody({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false },
          mutations: { retry: false },
        },
      })
  );

  return (
    <CanvasSurface showBackground>
      <QueryClientProvider client={queryClient}>
        <CyclePreviewProvider>
          <ConfettiInteractionsProvider>
            <UnreadChatProvider>
              <CoachPersonaProvider>
                <SnackbarProvider>
                  <ChartTooltipProvider>{children}</ChartTooltipProvider>
                </SnackbarProvider>
              </CoachPersonaProvider>
            </UnreadChatProvider>
          </ConfettiInteractionsProvider>
        </CyclePreviewProvider>
      </QueryClientProvider>
    </CanvasSurface>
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
      {size ? (
        <CanvasSurface showBackground={false}>
          <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
            <FrameInTheme
              key={storyId}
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
        </CanvasSurface>
      ) : (
        <CanvasBody>{renderStory()}</CanvasBody>
      )}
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
      key={storyId}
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
