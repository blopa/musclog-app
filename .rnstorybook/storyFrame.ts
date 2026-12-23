export const FRAME_QUERY_KEY = 'musclogFrame';
export const STORY_ID_QUERY_KEY = 'STORYBOOK_STORY_ID';
export const FRAME_MESSAGE_SOURCE = 'musclog-storybook-frame';
export const ACTION_EVENT = 'storybook/actions/action-event';
export const PREVIEW_STORAGE_KEY = 'musclog-storybook-preview';
export const FIT_DEVICE_ID = 'fit';

export type DevicePreset = {
  id: string;
  label: string;
  width: number;
  height: number;
};

export const DEVICE_PRESETS: readonly DevicePreset[] = [
  { id: 'small', label: 'Small phone', width: 320, height: 568 },
  { id: 'android', label: 'Android', width: 360, height: 800 },
  { id: 'iphone', label: 'iPhone', width: 390, height: 844 },
  { id: 'pixel', label: 'Pixel', width: 412, height: 915 },
  { id: 'tablet', label: 'Tablet', width: 768, height: 1024 },
];

export type DeviceChoice = { deviceId: string; landscape: boolean };

export const DEFAULT_DEVICE_CHOICE: DeviceChoice = { deviceId: FIT_DEVICE_ID, landscape: false };

export const DEFAULT_PREVIEW_THEME_ID = 'kinetic-scope';

export type FrameState = {
  themeId: string;
  plated: boolean;
  background: boolean;
  args: Record<string, unknown>;
};

export const PREVIEW_ARG = {
  theme: 'Theme',
  plated: 'Plated',
  background: 'Background',
  device: 'Device',
  rotate: 'Rotate',
} as const;

export type PreviewChoice = Omit<FrameState, 'args'> & DeviceChoice;

export const DEFAULT_PREVIEW_CHOICE: PreviewChoice = {
  themeId: DEFAULT_PREVIEW_THEME_ID,
  plated: true,
  background: true,
  ...DEFAULT_DEVICE_CHOICE,
};

export type ParentMessage = {
  source: typeof FRAME_MESSAGE_SOURCE;
  type: 'state';
  state: FrameState;
};

export type ChildMessage =
  | { source: typeof FRAME_MESSAGE_SOURCE; type: 'ready' }
  | { source: typeof FRAME_MESSAGE_SOURCE; type: 'action'; payload: unknown };

const MAX_DEPTH = 6;
const DROPPED = Symbol('dropped');

type PlainMode = 'drop' | 'label';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}

function toPlain(value: unknown, mode: PlainMode, depth: number, seen: Set<object>): unknown {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : DROPPED;
  }

  if (typeof value === 'function') {
    return mode === 'label' ? '[Function]' : DROPPED;
  }

  if (typeof value !== 'object' || depth >= MAX_DEPTH || seen.has(value)) {
    return mode === 'label' && value !== undefined ? '[Unserializable]' : DROPPED;
  }

  if ('$$typeof' in value) {
    return mode === 'label' ? '[Element]' : DROPPED;
  }

  seen.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((item) => {
        const plain = toPlain(item, mode, depth + 1, seen);

        return plain === DROPPED ? null : plain;
      });
    }

    if (!isPlainObject(value)) {
      return mode === 'label' ? '[Object]' : DROPPED;
    }

    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      const plain = toPlain(entry, mode, depth + 1, seen);
      if (plain !== DROPPED) {
        result[key] = plain;
      }
    }

    return result;
  } finally {
    seen.delete(value);
  }
}

export function serializableArgs(
  args: Record<string, unknown> | undefined
): Record<string, unknown> {
  const plain = toPlain(args ?? {}, 'drop', 0, new Set());

  return isPlainObject(plain) ? plain : {};
}

export function displayableActionPayload(payload: unknown): unknown {
  const plain = toPlain(payload, 'label', 0, new Set());

  return plain === DROPPED ? null : plain;
}

export function devicePresetById(deviceId: string): DevicePreset | undefined {
  return DEVICE_PRESETS.find((preset) => preset.id === deviceId);
}

export function deviceSize(choice: DeviceChoice): { width: number; height: number } | null {
  const preset = devicePresetById(choice.deviceId);
  if (!preset) {
    return null;
  }

  return choice.landscape
    ? { width: preset.height, height: preset.width }
    : { width: preset.width, height: preset.height };
}

export function parseDeviceChoice(raw: string | null | undefined): DeviceChoice {
  if (!raw) {
    return DEFAULT_DEVICE_CHOICE;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      return DEFAULT_DEVICE_CHOICE;
    }

    const deviceId =
      typeof parsed.deviceId === 'string' && devicePresetById(parsed.deviceId)
        ? parsed.deviceId
        : FIT_DEVICE_ID;

    return { deviceId, landscape: parsed.landscape === true };
  } catch {
    return DEFAULT_DEVICE_CHOICE;
  }
}

type RawPreviewChoice = { [Key in keyof PreviewChoice]?: unknown };

function isKnownDeviceId(deviceId: string): boolean {
  return deviceId === FIT_DEVICE_ID || devicePresetById(deviceId) !== undefined;
}

function normalizePreviewChoice(raw: RawPreviewChoice): PreviewChoice {
  return {
    themeId:
      typeof raw.themeId === 'string' && raw.themeId !== ''
        ? raw.themeId
        : DEFAULT_PREVIEW_CHOICE.themeId,
    plated: typeof raw.plated === 'boolean' ? raw.plated : DEFAULT_PREVIEW_CHOICE.plated,
    background:
      typeof raw.background === 'boolean' ? raw.background : DEFAULT_PREVIEW_CHOICE.background,
    deviceId:
      typeof raw.deviceId === 'string' && isKnownDeviceId(raw.deviceId)
        ? raw.deviceId
        : FIT_DEVICE_ID,
    landscape: raw.landscape === true,
  };
}

export function previewChoiceFromArgs(args: Record<string, unknown> | undefined): PreviewChoice {
  const source = args ?? {};

  return normalizePreviewChoice({
    themeId: source[PREVIEW_ARG.theme],
    plated: source[PREVIEW_ARG.plated],
    background: source[PREVIEW_ARG.background],
    deviceId: source[PREVIEW_ARG.device],
    landscape: source[PREVIEW_ARG.rotate],
  });
}

export function previewArgsFromChoice(choice: PreviewChoice): Record<string, unknown> {
  return {
    [PREVIEW_ARG.theme]: choice.themeId,
    [PREVIEW_ARG.plated]: choice.plated,
    [PREVIEW_ARG.background]: choice.background,
    [PREVIEW_ARG.device]: choice.deviceId,
    [PREVIEW_ARG.rotate]: choice.landscape,
  };
}

export function withoutPreviewArgs(
  args: Record<string, unknown> | undefined
): Record<string, unknown> {
  const reserved = new Set<string>(Object.values(PREVIEW_ARG));

  return Object.fromEntries(Object.entries(args ?? {}).filter(([key]) => !reserved.has(key)));
}

export function samePreviewChoice(first: PreviewChoice, second: PreviewChoice): boolean {
  return (
    first.themeId === second.themeId &&
    first.plated === second.plated &&
    first.background === second.background &&
    first.deviceId === second.deviceId &&
    first.landscape === second.landscape
  );
}

export function parsePreviewChoice(raw: string | null | undefined): PreviewChoice {
  if (!raw) {
    return DEFAULT_PREVIEW_CHOICE;
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    return isPlainObject(parsed) ? normalizePreviewChoice(parsed) : DEFAULT_PREVIEW_CHOICE;
  } catch {
    return DEFAULT_PREVIEW_CHOICE;
  }
}

export function isFrameSearch(search: string | null | undefined): boolean {
  return new URLSearchParams(search ?? '').get(FRAME_QUERY_KEY) === '1';
}

export function isStoryFrame(): boolean {
  return typeof window !== 'undefined' && isFrameSearch(window.location?.search);
}

export function frameUrl(href: string, storyId: string): string {
  const url = new URL(href);
  url.search = '';
  url.hash = '';
  url.searchParams.set(FRAME_QUERY_KEY, '1');
  url.searchParams.set(STORY_ID_QUERY_KEY, storyId);

  return url.toString();
}

function isFrameState(value: unknown): value is FrameState {
  return (
    isPlainObject(value) &&
    typeof value.themeId === 'string' &&
    typeof value.plated === 'boolean' &&
    typeof value.background === 'boolean' &&
    isPlainObject(value.args)
  );
}

export function parseParentMessage(data: unknown): ParentMessage | null {
  if (!isPlainObject(data) || data.source !== FRAME_MESSAGE_SOURCE || data.type !== 'state') {
    return null;
  }

  return isFrameState(data.state)
    ? { source: FRAME_MESSAGE_SOURCE, type: 'state', state: data.state }
    : null;
}

export function parseChildMessage(data: unknown): ChildMessage | null {
  if (!isPlainObject(data) || data.source !== FRAME_MESSAGE_SOURCE) {
    return null;
  }

  if (data.type === 'ready') {
    return { source: FRAME_MESSAGE_SOURCE, type: 'ready' };
  }

  if (data.type === 'action' && 'payload' in data) {
    return { source: FRAME_MESSAGE_SOURCE, type: 'action', payload: data.payload };
  }

  return null;
}
