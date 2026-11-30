import { useEffect, useRef } from 'react';

import { useVoiceActions, useVoiceTask } from '@/hooks/useVoiceActions';

type WorkoutsVoiceHandlers = {
  openPreview: (templateId: string, planId?: string) => void;
  isPreviewOpen: boolean;
};

const WORKOUT_KINDS = ['previewWorkout'] as const;

export function useWorkoutsVoiceActions({ openPreview, isPreviewOpen }: WorkoutsVoiceHandlers) {
  const openRef = useRef(openPreview);
  useEffect(() => {
    openRef.current = openPreview;
  });
  const { begin } = useVoiceTask(isPreviewOpen);

  useVoiceActions(WORKOUT_KINDS, ({ templateId, planId }) => {
    begin();
    openRef.current(templateId, planId);
  });
}
