import { useRef } from 'react';
import type { ViewInstance } from 'react-native';
import { action } from 'storybook/actions';
// Suppress native files, system sharing and browser downloads; preserve the real UI.
export function useChartCapture() {
  const captureRef = useRef<ViewInstance>(null);
  return {
    captureRef,
    isCapturing: false,
    captureAndShare: async (title: string) => {
      action('Chart share (fixture)')(title);
    },
  };
}
