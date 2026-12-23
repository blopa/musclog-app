import type { ReactNode } from 'react';
import { action } from 'storybook/actions';
const openCamera = action('Camera requested (preview only)');
const setCurrentDate = action('Camera log date changed');
export function useSmartCamera() {
  return { openCamera, setCurrentDate };
}

export function SmartCameraProvider({ children }: { children: ReactNode }) {
  return children;
}
