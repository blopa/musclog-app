import type { Preview } from '@storybook/react-native';

import { THEME_IDS } from '@/constants/settings';

import { SUPPORTS_DEVICE_FRAME } from './DeviceFrame';
import {
  DEFAULT_PREVIEW_CHOICE,
  DEVICE_PRESETS,
  FIT_DEVICE_ID,
  PREVIEW_ARG,
  previewArgsFromChoice,
} from './storyFrame';

const DEVICE_LABELS: Record<string, string> = {
  [FIT_DEVICE_ID]: 'Fit window',
  ...Object.fromEntries(
    DEVICE_PRESETS.map((preset) => [preset.id, `${preset.label} ${preset.width}×${preset.height}`])
  ),
};

export const COLOR_ARG_MATCHER = new RegExp(
  `^(?!${PREVIEW_ARG.background}$).*(background|color)$`,
  'i'
);

export const PREVIEW_ARGS = previewArgsFromChoice(DEFAULT_PREVIEW_CHOICE);

export const PREVIEW_ARG_TYPES: NonNullable<Preview['argTypes']> = {
  [PREVIEW_ARG.theme]: { options: [...THEME_IDS], control: { type: 'select' } },
  [PREVIEW_ARG.plated]: { control: { type: 'boolean' } },
  [PREVIEW_ARG.background]: { control: { type: 'boolean' } },
  [PREVIEW_ARG.device]: SUPPORTS_DEVICE_FRAME
    ? { options: Object.keys(DEVICE_LABELS), control: { type: 'select', labels: DEVICE_LABELS } }
    : { control: false },
  [PREVIEW_ARG.rotate]: SUPPORTS_DEVICE_FRAME
    ? { control: { type: 'boolean' }, if: { arg: PREVIEW_ARG.device, neq: FIT_DEVICE_ID } }
    : { control: false },
};
