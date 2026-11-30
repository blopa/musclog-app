export const MIN_SCALE = 1;
export const MAX_SCALE = 5;
export const DOUBLE_TAP_SCALE = 2.5;
const REST_EPSILON = 0.02;

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export function clamp(value: number, min: number, max: number): number {
  'worklet';
  return Math.min(max, Math.max(min, value));
}

export function clampScale(scale: number): number {
  'worklet';
  if (!Number.isFinite(scale)) {
    return MIN_SCALE;
  }

  return clamp(scale, MIN_SCALE, MAX_SCALE);
}

export function isAtRest(scale: number): boolean {
  'worklet';
  return scale <= MIN_SCALE + REST_EPSILON;
}

export function maxTranslation(scale: number, viewport: Size, content: Size): Point {
  'worklet';
  return {
    x: Math.max(0, (content.width * scale - viewport.width) / 2),
    y: Math.max(0, (content.height * scale - viewport.height) / 2),
  };
}

export function clampTranslation(
  translation: Point,
  scale: number,
  viewport: Size,
  content: Size
): Point {
  'worklet';
  const max = maxTranslation(scale, viewport, content);
  return {
    x: clamp(translation.x, -max.x, max.x),
    y: clamp(translation.y, -max.y, max.y),
  };
}

export function zoomAroundPoint(
  current: { scale: number; translation: Point },
  nextScale: number,
  focal: Point,
  viewport: Size,
  content: Size
): { scale: number; translation: Point } {
  'worklet';
  const scale = clampScale(nextScale);
  const ratio = scale / current.scale;
  const translation = clampTranslation(
    {
      x: focal.x - (focal.x - current.translation.x) * ratio,
      y: focal.y - (focal.y - current.translation.y) * ratio,
    },
    scale,
    viewport,
    content
  );
  return { scale, translation };
}

export function doubleTapTargetScale(currentScale: number): number {
  'worklet';
  return isAtRest(currentScale) ? DOUBLE_TAP_SCALE : MIN_SCALE;
}

export function fitContain(image: Size, viewport: Size): Size {
  'worklet';
  if (!(image.width > 0) || !(image.height > 0)) {
    return viewport;
  }

  const ratio = Math.min(viewport.width / image.width, viewport.height / image.height);
  return { width: image.width * ratio, height: image.height * ratio };
}

export const DISMISS_DISTANCE = 120;

export function shouldDismissOnSwipe(translationY: number, scale: number): boolean {
  'worklet';
  return isAtRest(scale) && translationY > DISMISS_DISTANCE;
}
