import { useEffect, useEffectEvent, useRef } from 'react';
import { UPDATE_STORY_ARGS } from 'storybook/internal/core-events';
import { addons } from 'storybook/preview-api';

import {
  parsePreviewChoice,
  PREVIEW_STORAGE_KEY,
  previewArgsFromChoice,
  type PreviewChoice,
  samePreviewChoice,
} from './storyFrame';

let remembered: PreviewChoice | null = null;

function readStored(): string | null {
  try {
    return globalThis.localStorage?.getItem(PREVIEW_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

function rememberedChoice(): PreviewChoice {
  remembered ??= parsePreviewChoice(readStored());

  return remembered;
}

function remember(choice: PreviewChoice) {
  remembered = choice;
  try {
    globalThis.localStorage?.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(choice));
  } catch {
    return;
  }
}

export function useRememberedPreviewChoice(storyId: string, choice: PreviewChoice) {
  const lastStoryId = useRef<string | null>(null);

  const sync = useEffectEvent(() => {
    if (lastStoryId.current !== storyId) {
      lastStoryId.current = storyId;
      const stored = rememberedChoice();
      if (!samePreviewChoice(stored, choice)) {
        addons
          .getChannel()
          .emit(UPDATE_STORY_ARGS, { storyId, updatedArgs: previewArgsFromChoice(stored) });
      }

      return;
    }

    remember(choice);
  });

  useEffect(() => {
    sync();
  }, [
    storyId,
    choice.themeId,
    choice.plated,
    choice.background,
    choice.deviceId,
    choice.landscape,
  ]);
}
