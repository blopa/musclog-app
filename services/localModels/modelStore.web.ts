/**
 * Web has no filesystem to install a model into: every call reports "unsupported" and does
 * nothing. Same exports as `modelStore.ts` (`platformModuleParity`).
 */
import { DEFAULT_LOCAL_MODEL, LOCAL_TEXT_MODEL, VOICE_ROUTER_MODEL } from '@/constants/localModels';
import {
  DEFAULT_LOCAL_MODEL_SELECTION,
  type LocalModelSelection,
  NOT_INSTALLED,
  type SpaceCheck,
} from '@/utils/localModels/install';

import { isDevWebLocalModel } from './devWebBridge';
import type { InstalledLocalModel } from './modelFolders';
import type { LocalModelSnapshot, LocalModelStore } from './modelStore';

export type { LocalModelSnapshot, LocalModelStore };

// Under the dev server the model "is installed": `llamaRuntime.web.ts` forwards to a desktop
// llama-server (`devWebBridge.ts`). Production web stays unsupported, and so do the optional models.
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
  };
}

export const localModelStore: LocalModelStore = inertStore(DEFAULT_LOCAL_MODEL, snapshot);

export const localTextModelStore: LocalModelStore = inertStore(LOCAL_TEXT_MODEL, optionalSnapshot);

export const localRouterStore: LocalModelStore = inertStore(VOICE_ROUTER_MODEL, optionalSnapshot);

export function registerLocalModelUnloader(_fn: () => Promise<void>) {}

export function getLocalModelRoot(): string | null {
  return null;
}

export async function getFreeDiskBytes(): Promise<number | null> {
  return null;
}

export async function deleteLocalModel(): Promise<void> {}

export function resetLocalModelStoreForTests() {}
