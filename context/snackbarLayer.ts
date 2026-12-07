import { createContext } from 'react';

import type { SnackbarType } from '@/components/Snackbar';

export type SnackbarLayer = {
  snackbars: SnackbarType[];
  dismissSnackbar: (id: number) => void;
  topHostId: number | null;
  rootHostId: number | null;
  registerHost: (id: number) => () => void;
  onSnackbarTouchStart: () => boolean;
};

export const SnackbarLayerContext = createContext<SnackbarLayer | null>(null);
