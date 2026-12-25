import { Platform } from 'react-native';

const blurFilter = (px: number): object =>
  Platform.OS === 'web' ? { filter: `blur(${px}px)` } : { filter: [{ blur: px }] };

export const INTAKE_BLUR = blurFilter(4);

export const INTAKE_HEAVY_BLUR = blurFilter(8);
