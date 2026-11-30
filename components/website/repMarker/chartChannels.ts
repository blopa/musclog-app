import { BRAND_GREEN_BRIGHT, HEADING_TEXT, hue } from '@/components/website/websiteColors';
import type { ChannelKey } from '@/utils/repMarkerData';

export const ACCENT_YELLOW = hue('amber');
export const ACCENT_RED = hue('error');

export const CHART_COLORS: Record<ChannelKey, string> = {
  accelMag: HEADING_TEXT,
  accelX: hue('warning'),
  accelY: hue('amber'),
  accelZ: BRAND_GREEN_BRIGHT,
  angleX: hue('warning'),
  angleY: hue('amber'),
  angleZ: BRAND_GREEN_BRIGHT,
  px: hue('info'),
  py: hue('purple'),
  pz: hue('pink'),
};

export const CHART_LABELS: Record<ChannelKey, string> = {
  accelMag: 'accel |a|',
  accelX: 'accel.x',
  accelY: 'accel.y',
  accelZ: 'accel.z',
  angleX: 'angle.x',
  angleY: 'angle.y',
  angleZ: 'angle.z',
  px: 'pos.x',
  py: 'pos.y',
  pz: 'pos.z',
};

export const ORIENTATION_CHANNELS: ChannelKey[] = ['angleX', 'angleY', 'angleZ', 'accelMag'];
export const ORIENTATION_DEFAULT: ChannelKey[] = ['angleX', 'angleY', 'angleZ'];

export const ACCEL_CHANNELS: ChannelKey[] = [
  'accelX',
  'accelY',
  'accelZ',
  'accelMag',
  'px',
  'py',
  'pz',
];
export const ACCEL_DEFAULT: ChannelKey[] = ['accelX', 'accelY', 'accelZ', 'accelMag'];
