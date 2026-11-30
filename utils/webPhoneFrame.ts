export const WEB_DESKTOP_PHONE_FRAME_MIN_WIDTH = 1024;

export type WebModalLayerVariant = 'fullscreen' | 'centered' | 'layer';

export function useWebDesktopPhoneFrame(): boolean {
  return false;
}

export function useWebModalLayerStyle(_options?: {
  variant?: WebModalLayerVariant;
}): Record<string, unknown> | undefined {
  return undefined;
}

export function useWebBottomDockLayerStyle(): Record<string, unknown> | undefined {
  return undefined;
}
