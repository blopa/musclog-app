import { useCallback } from 'react';

import type { AiProviderKind } from '@/constants/ai';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import {
  providerAllowsThinking,
  type ThinkingLevel,
  thinkingLevelChangeGate,
} from '@/utils/aiThinkingLevel';
import { authenticateForDangerousAction } from '@/utils/dangerousActionAuth';

export type ThinkingLevelPending = { level: ThinkingLevel; auth: boolean } | null;

type Options = {
  value: ThinkingLevel;
  provider: AiProviderKind | null;
  onChange: (level: ThinkingLevel) => void;
  authPrompt: string;
  parentVisible?: boolean;
};

export function useThinkingLevelChange({
  value,
  provider,
  onChange,
  authPrompt,
  parentVisible = true,
}: Options) {
  const [pending, setPending] = useSubModalState<ThinkingLevelPending>(parentVisible, null);
  const allowed = providerAllowsThinking(provider);

  const request = useCallback(
    (level: ThinkingLevel) => {
      if (!allowed || level === value) {
        return;
      }

      const gate = thinkingLevelChangeGate(value, level, provider);

      if (gate === 'none') {
        onChange(level);
        return;
      }

      setPending({ level, auth: gate === 'noteAndAuth' });
    },
    [allowed, value, provider, onChange, setPending]
  );

  const cancel = useCallback(() => setPending(null), [setPending]);

  const confirm = useCallback(async () => {
    const current = pending;
    setPending(null);

    if (!current) {
      return;
    }

    if (current.auth && !(await authenticateForDangerousAction(authPrompt))) {
      return;
    }

    onChange(current.level);
  }, [pending, authPrompt, onChange, setPending]);

  return { allowed, pending, request, cancel, confirm };
}
