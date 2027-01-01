import {
  DEFAULT_LOCAL_MODEL,
  LOCAL_TEXT_MODEL,
  type LocalModelManifest,
  TEXT_READER_MODELS,
  VOICE_ROUTER_MODEL,
} from '@/constants/localModels';
import { SPEECH_MODELS } from '@/constants/speechModels';
import type { LocalModelSnapshot, LocalModelStore } from '@/services/localModels/modelStore';
import { DEFAULT_LOCAL_MODEL_SELECTION, NOT_INSTALLED } from '@/utils/localModels/install';
const noop = async () => {};

function make(manifest: LocalModelManifest, projector = false): LocalModelStore {
  const snapshot: LocalModelSnapshot = {
    supported: true,
    state: NOT_INSTALLED,
    selection: projector ? DEFAULT_LOCAL_MODEL_SELECTION : { withProjector: false },
    updateAvailable: false,
    projectorInstalled: false,
  };
  return {
    manifest,
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    refresh: noop,
    getInstalled: async () => null,
    getSpaceCheck: async () => ({ enough: true }),
    start: noop,
    pause: noop,
    resume: noop,
    cancel: noop,
    remove: noop,
    importFiles: async () => ({ ok: false, reason: 'unsupported' }),
  };
}

export const localModelStore = make(DEFAULT_LOCAL_MODEL, true);
export const localTextModelStore = make(LOCAL_TEXT_MODEL);
export const localRouterStore = make(VOICE_ROUTER_MODEL);
export const localTextReaderStores = {
  large: make(TEXT_READER_MODELS.large),
  small: make(TEXT_READER_MODELS.small),
};
export const localSpeechModelStores = {
  tiny: make(SPEECH_MODELS.tiny),
  base: make(SPEECH_MODELS.base),
  small: make(SPEECH_MODELS.small),
};
export function registerLocalModelUnloader() {}

export function registerTextReaderRelease() {}

export function getLocalModelRoot() {
  return null;
}

export async function getFreeDiskBytes() {
  return 12000000000;
}

export const deleteLocalModel = noop;
export const deleteAllLocalAiModels = noop;
export function resetLocalModelStoreForTests() {}
