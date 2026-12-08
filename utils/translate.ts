import type { TFunction } from 'i18next';

export type Translate = (key: string, options?: Record<string, unknown>) => string;

export function toTranslate(t: TFunction<any, any>): Translate {
  return (key, options) => (options ? t(key, options) : t(key));
}
