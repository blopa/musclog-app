import type { z } from 'zod';

export type WeightUnit = 'kg' | 'lbs';

export type ScaleDisplayUnit = WeightUnit | 'st';

type CamelCase<K extends string> = K extends `${infer H}_${infer T}`
  ? `${H}${Capitalize<CamelCase<T>>}`
  : K;

export type AdapterOptions<S extends Record<string, z.ZodType>> = {
  readonly [K in keyof S & string as CamelCase<K>]?: NonNullable<z.output<S[K]>>;
};
