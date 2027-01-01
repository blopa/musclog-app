import {
  DEFAULT_LOCAL_MODEL,
  LOCAL_TEXT_MODEL,
  TEXT_READER_IDS,
  TEXT_READER_MODELS,
  type TextReaderId,
  VOICE_ROUTER_MODEL,
} from '@/constants/localModels';
import { SPEECH_MODEL_IDS, SPEECH_MODELS, type SpeechModelId } from '@/constants/speechModels';
import {
  DEFAULT_LOCAL_MODEL_SELECTION,
  type LocalModelSelection,
  NOT_INSTALLED,
  type SpaceCheck,
} from '@/utils/localModels/install';

import { devVoiceRouterBaseUrl, isDevWebLocalModel } from './devWebBridge';
import type { InstalledLocalModel } from './modelFolders';
import type { LocalModelSnapshot, LocalModelStore } from './modelStore';
import { createSimulatedModelStore } from './webSimulation';

export type { LocalModelSnapshot, LocalModelStore };

const devBridge = isDevWebLocalModel();
const snapshot: LocalModelSnapshot = {
  supported: devBridge,
  state: devBridge
    ? { kind: 'ready', revision: 'dev-web-bridge', withProjector: true }
    : NOT_INSTALLED,
  selection: DEFAULT_LOCAL_MODEL_SELECTION,
  updateAvailable: false,
  projectorInstalled: devBridge,
};

const optionalSnapshot: LocalModelSnapshot = {
  supported: false,
  state: NOT_INSTALLED,
  selection: { withProjector: false },
  updateAvailable: false,
  projectorInstalled: false,
};

const routerSnapshot: LocalModelSnapshot = devVoiceRouterBaseUrl()
  ? {
      supported: true,
      state: { kind: 'ready', revision: 'dev-web-bridge', withProjector: false },
      selection: { withProjector: false },
      updateAvailable: false,
      projectorInstalled: false,
    }
  : optionalSnapshot;

const ENOUGH: SpaceCheck = { enough: true };

function inertStore(
  manifest: LocalModelStore['manifest'],
  state: LocalModelSnapshot
): LocalModelStore {
  return {
    manifest,
    getSnapshot: () => state,
    subscribe: (_listener: () => void) => () => undefined,
    refresh: async () => {},
    getInstalled: async (): Promise<InstalledLocalModel | null> => null,
    getSpaceCheck: async (_selection: LocalModelSelection) => ENOUGH,
    start: async (_selection?: LocalModelSelection) => {},
    pause: async () => {},
    resume: async () => {},
    cancel: async () => {},
    remove: async () => {},
    importFiles: async () => ({ ok: false, reason: 'unsupported' }),
  };
}

const simulated = createSimulatedModelStore(DEFAULT_LOCAL_MODEL);
const simulatedRouter = createSimulatedModelStore(VOICE_ROUTER_MODEL, { persists: false });

export const localModelStore: LocalModelStore =
  simulated ?? inertStore(DEFAULT_LOCAL_MODEL, snapshot);

export const localTextModelStore: LocalModelStore = inertStore(LOCAL_TEXT_MODEL, optionalSnapshot);

export const localRouterStore: LocalModelStore =
  simulatedRouter ?? inertStore(VOICE_ROUTER_MODEL, routerSnapshot);

export const localSpeechModelStores = Object.fromEntries(
  SPEECH_MODEL_IDS.map((id) => [id, inertStore(SPEECH_MODELS[id], optionalSnapshot)])
) as Record<SpeechModelId, LocalModelStore>;

export const localTextReaderStores = Object.fromEntries(
  TEXT_READER_IDS.map((id) => [id, inertStore(TEXT_READER_MODELS[id], optionalSnapshot)])
) as Record<TextReaderId, LocalModelStore>;

export function registerTextReaderRelease(_fn: () => Promise<void>) {}

export function registerLocalModelUnloader(_fn: () => Promise<void>) {}

export function getLocalModelRoot(): string | null {
  return null;
}

export async function getFreeDiskBytes(): Promise<number | null> {
  return null;
}

export async function deleteLocalModel(): Promise<void> {
  await simulated?.remove();
}

export const deleteAllLocalAiModels = deleteLocalModel;

export function resetLocalModelStoreForTests() {}
