import type { PressableProps } from 'react-native';

export const PRESS_RIPPLE_DELAY_MS = 130;

export type PressRippleProps = Pick<PressableProps, 'android_ripple' | 'unstable_pressDelay'>;

const NO_RIPPLE: PressRippleProps = {};

export function pressDelayProps(os: string): Pick<PressableProps, 'unstable_pressDelay'> {
  return os === 'android' ? { unstable_pressDelay: PRESS_RIPPLE_DELAY_MS } : NO_RIPPLE;
}

export function pressRippleProps(options: {
  os: string;
  color: string;
  delayed?: boolean;
}): PressRippleProps {
  if (options.os !== 'android') {
    return NO_RIPPLE;
  }

  return {
    android_ripple: { color: options.color, borderless: false, foreground: true },
    ...(options.delayed === false ? {} : pressDelayProps(options.os)),
  };
}
