export const TAG_CLOUD_LEVELS = 5;

export function tagCloudLevel(count: number, min: number, max: number): number {
  const top = TAG_CLOUD_LEVELS - 1;
  if (max <= min) {
    return Math.floor(top / 2);
  }

  const share = (Math.log(count) - Math.log(min)) / (Math.log(max) - Math.log(min));
  return Math.min(top, Math.max(0, Math.round(share * top)));
}
