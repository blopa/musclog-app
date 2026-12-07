import { createContext } from 'react';

import type { SnackbarType } from '@/components/Snackbar';

export type SnackbarLayer = {
  snackbar: SnackbarType | null;
  dismissSnackbar: (id: number) => void;
  topHostId: number | null;
  registerHost: (id: number) => () => void;
  onSnackbarTouchStart: () => boolean;
};

export const SnackbarLayerContext = createContext<SnackbarLayer | null>(null);
