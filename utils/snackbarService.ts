export type SnackbarOptions = {
  subtitle?: string;
  action?: string;
  onAction?: () => void;
  secondaryAction?: string;
  onSecondaryAction?: () => void;
  duration?: number;
  onPress?: () => void;
};

type ShowSnackbarFunction = (
  type: 'success' | 'error',
  message: string,
  options?: SnackbarOptions
) => void;

let showSnackbarRef: ShowSnackbarFunction | null = null;

export function registerSnackbarService(showSnackbar: ShowSnackbarFunction) {
  showSnackbarRef = showSnackbar;
}

export function unregisterSnackbarService() {
  showSnackbarRef = null;
}

export function showSnackbar(
  type: 'success' | 'error',
  message: string,
  options?: SnackbarOptions
) {
  if (showSnackbarRef) {
    showSnackbarRef(type, message, options);
  } else {
    console.warn('[Snackbar] Service not registered:', message);
  }
}
