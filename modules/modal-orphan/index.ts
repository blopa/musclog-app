import { requireOptionalNativeModule } from 'expo';

export type OrphanedModal = {
  id: string;
  contentViews: number;
  depth: number;
};

export type OrphanDismissal = 'dismissed' | 'gone' | 'blocked';

export type ModalOrphanNativeModule = {
  findOrphan(): Promise<OrphanedModal | null>;
  dismissOrphan(id: string): Promise<OrphanDismissal>;
};

export const modalOrphanModule =
  requireOptionalNativeModule<ModalOrphanNativeModule>('ModalOrphan');
