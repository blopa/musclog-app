import { useCallback } from 'react';

import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';

type DiscardGuardOptions = {
  visible: boolean;
  isDirty: boolean;
  onDiscard: () => void;
};

export function useDiscardGuard({ visible, isDirty, onDiscard }: DiscardGuardOptions) {
  const [isConfirming, setIsConfirming] = useSubModalVisibility(visible);

  const requestClose = useCallback(() => {
    if (isDirty) {
      setIsConfirming(true);

      return;
    }

    onDiscard();
  }, [isDirty, onDiscard, setIsConfirming]);

  const closeConfirmation = useCallback(() => setIsConfirming(false), [setIsConfirming]);

  return {
    requestClose,
    confirmationProps: {
      visible: isConfirming,
      onClose: closeConfirmation,
      onConfirm: onDiscard,
    },
  };
}
