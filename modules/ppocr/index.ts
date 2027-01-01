import { requireOptionalNativeModule } from 'expo';

import type { ReaderLine, ReaderOptions } from '@/services/downloadedTextReader';

export type PpOcrNativeModule = {
  load(options: ReaderOptions): Promise<void>;
  detect(imagePath: string): Promise<ReaderLine[]>;
  unload(): Promise<void>;
};

export const ppOcrModule: PpOcrNativeModule | null =
  typeof requireOptionalNativeModule === 'function'
    ? requireOptionalNativeModule<PpOcrNativeModule>('PpOcr')
    : null;
