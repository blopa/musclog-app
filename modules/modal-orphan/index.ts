import { requireOptionalNativeModule } from 'expo';

export type OrphanedModal = {
  id: string;
  contentViews: number;
  depth: number;
};

export type ModalOrphanNativeModule = {
  findOrphan(): Promise<OrphanedModal | null>;
  dismissOrphan(id: string): Promise<boolean>;
};

export const modalOrphanModule =
  requireOptionalNativeModule<ModalOrphanNativeModule>('ModalOrphan');
