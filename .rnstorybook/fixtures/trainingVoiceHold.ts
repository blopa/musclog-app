import { useState } from 'react';
import { action } from 'storybook/actions';

import type {
  HoldToTranscribe,
  HoldToTranscribeOptions,
  HoldToTranscribeOutcome,
  HoldToTranscribePhase,
} from '@/hooks/useHoldToTranscribe';
import { createVoiceLevelMeter } from '@/utils/voiceLevel';

/** Synthetic press/hold transcript; never starts the microphone or a model download. */
export function useHoldToTranscribe(options?: HoldToTranscribeOptions): HoldToTranscribe {
  const [phase, setPhase] = useState<HoldToTranscribePhase>('idle');
  const [locked, setLocked] = useState(false);
  const [outcome, setOutcome] = useState<HoldToTranscribeOutcome | null>(null);
  const [level] = useState(createVoiceLevelMeter);
  const text = '60 kilograms, 8 reps, 2 reps in reserve';
  const reset = () => {
    setPhase('idle');
    setLocked(false);
  };

  return {
    phase,
    locked,
    level,
    outcome,
    liveText: phase === 'listening' ? text : '',
    onPressIn: () => {
      setOutcome(null);
      setPhase('listening');
    },
    onPressOut: () => {
      reset();
      if (!options?.onText?.(text)) {
        setOutcome({ kind: 'text', text });
      }
    },
    lock: () => setLocked(true),
    cancel: () => {
      reset();
      setOutcome(null);
    },
    dismissOutcome: () => setOutcome(null),
    downloadLanguage: async () => {
      action('Model download simulated')();
    },
    allowBrowserRecognition: async () => {
      action('Speech permission simulated')();
    },
  };
}
