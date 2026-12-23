import { useCallback } from 'react';
import { action } from 'storybook/actions';

export function useNativeShareText() {
  const shareText = useCallback(async () => {
    action('Share text (preview cancellation)')();
    return { action: 'dismissedAction' };
  }, []);
  return { shareText };
}
