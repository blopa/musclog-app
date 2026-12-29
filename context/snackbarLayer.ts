import type { SnackbarMessage } from 'platework/src/components/Snackbar';
import { createContext } from 'react';

export type SnackbarLayer = {
  snackbar: SnackbarMessage | null;
  dismissSnackbar: (id: number) => void;
  topHostId: number | null;
  topHostIsRoot: boolean;
  registerHost: (id: number, isRoot?: boolean) => () => void;
  onSnackbarTouchStart: () => boolean;
};

export const SnackbarLayerContext = createContext<SnackbarLayer | null>(null);
