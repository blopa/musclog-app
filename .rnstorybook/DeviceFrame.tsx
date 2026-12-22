import type { FrameState } from './storyFrame';

export const SUPPORTS_DEVICE_FRAME = false;

export type DeviceFrameProps = {
  storyId: string;
  width: number;
  height: number;
  borderColor: string;
  state: FrameState;
};

export function DeviceFrame(_props: DeviceFrameProps) {
  return null;
}
