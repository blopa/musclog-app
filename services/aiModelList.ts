import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { AI_MODEL_LIST_NEXT_CHECK_KEY, AI_MODEL_LIST_STORAGE_KEY } from '@/constants/misc';
import { SETTINGS } from '@/constants/settingDefinitions';
import { waitForDbReady } from '@/database/dbReady';
import { SettingsService } from '@/database/services/SettingsService';
import {
  AI_MODEL_LIST_PATH,
  type AiModelList,
  applyDownloadedAiModelList,
  getAiModelList,
  parseAiModelList,
  subscribeAiModelList,
} from '@/utils/aiModelList';
import { handleError } from '@/utils/handleError';
import { reportMessage } from '@/utils/sentry';

export const AI_MODEL_LIST_URL = `https://musclog.app/${AI_MODEL_LIST_PATH}`;

const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
const RETRY_INTERVAL_MS = 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;

let loading: Promise<void> | null = null;
let refreshing: Promise<void> | null = null;
let forcedRefreshing: Promise<void> | null = null;

/**
 * Subscribes a React component to updates to the active AI model list.
 */
export function useAiModelList(): AiModelList {
  return useSyncExternalStore(subscribeAiModelList, getAiModelList, getAiModelList);
}

/**
 * Loads any downloaded AI model list from AsyncStorage once per session, retrying if a read fails.
 */
export function loadStoredAiModelList(): Promise<void> {
  loading ??= AsyncStorage.getItem(AI_MODEL_LIST_STORAGE_KEY)
    .then((text) => applyDownloadedAiModelList(text ? parseAiModelList(text) : null))
    .catch((error) => {
      loading = null;
      handleError(error, 'aiModelList.load', { showSnackbar: false });
    });
  return loading;
}

async function hasOwnAiKey(): Promise<boolean> {
  const keys = await Promise.all([
    SettingsService.getGoogleGeminiApiKey(),
    SettingsService.getOpenAiApiKey(),
    SettingsService.getClaudeApiKey(),
  ]);
  return keys.some((key) => key.trim() !== '');
}

async function downloadList(): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(AI_MODEL_LIST_URL, { signal: controller.signal });
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function refreshIfDue(force: boolean): Promise<void> {
  await loadStoredAiModelList();
  if (process.env.EXPO_PUBLIC_SCREENSHOT_MODE === '1') {
    return;
  }

  const now = Date.now();
  if (!force) {
    const nextCheck = Number(await AsyncStorage.getItem(AI_MODEL_LIST_NEXT_CHECK_KEY)) || 0;
    if (now < nextCheck && nextCheck - now <= CHECK_INTERVAL_MS) {
      return;
    }
  }

  await waitForDbReady();
  if (!(await SettingsService.get(SETTINGS.autoUpdateAiModels)) || !(await hasOwnAiKey())) {
    await AsyncStorage.setItem(AI_MODEL_LIST_NEXT_CHECK_KEY, String(now + CHECK_INTERVAL_MS));
    return;
  }

  await AsyncStorage.setItem(AI_MODEL_LIST_NEXT_CHECK_KEY, String(now + RETRY_INTERVAL_MS));
  const text = await downloadList();
  if (text === null) {
    return;
  }

  const list = parseAiModelList(text);
  if (!list) {
    reportMessage('ai-model-list-unusable');
    return;
  }

  if (list.revision > getAiModelList().revision) {
    await AsyncStorage.setItem(AI_MODEL_LIST_STORAGE_KEY, text);
    applyDownloadedAiModelList(list);
  }

  await AsyncStorage.setItem(AI_MODEL_LIST_NEXT_CHECK_KEY, String(now + CHECK_INTERVAL_MS));
}

function runRefresh(force: boolean): Promise<void> {
  return refreshIfDue(force).catch((error) =>
    handleError(error, 'aiModelList.refresh', { showSnackbar: false })
  );
}

/**
 * Checks for a newer AI model list when due, or immediately when `force` is true.
 * A forced refresh waits for any in-flight non-forced pass and then runs a fresh check.
 */
export function refreshAiModelList(options?: { force?: boolean }): Promise<void> {
  const force = options?.force ?? false;
  if (!force) {
    if (refreshing) {
      return refreshing;
    }

    const current = runRefresh(false).finally(() => {
      if (refreshing === current) {
        refreshing = null;
      }
    });
    refreshing = current;
    return current;
  }

  if (forcedRefreshing) {
    return forcedRefreshing;
  }

  const previous = refreshing;
  const current = (previous ? previous.then(() => runRefresh(true)) : runRefresh(true)).finally(
    () => {
      if (forcedRefreshing === current) {
        forcedRefreshing = null;
      }

      if (refreshing === current) {
        refreshing = null;
      }
    }
  );
  forcedRefreshing = current;
  refreshing = current;
  return current;
}
