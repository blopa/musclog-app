import type { LanguageKeys } from '@/lang/lang';

export type BaseLanguage = LanguageKeys extends `${infer Base}-${string}` ? Base : never;
