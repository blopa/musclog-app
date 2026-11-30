import { Platform } from 'react-native';

export const blurFilter = (px: number): object =>
  Platform.OS === 'web' ? { filter: `blur(${px}px)` } : { filter: [{ blur: px }] };
