import { useSegments } from 'expo-router';
import { useEffect } from 'react';

import { isStaticExport } from '@/constants/platform';
import { pruneWorkoutInsights } from '@/utils/activeWorkoutStorage';
import { captureBootException } from '@/utils/bootErrorReporting';
import { removeOrphanDraftPhotos } from '@/utils/drafts/draftStore';
import { inBackground } from '@/utils/inBackground';

export function useOrphanCleanup() {
  const segments = useSegments();
  const isInsideWorkoutDomain = segments[0] === 'workout';

  useEffect(() => {
    if (!isStaticExport) {
      inBackground(removeOrphanDraftPhotos(), 'AppBoot.removeOrphanDraftPhotos');
    }
  }, []);

  useEffect(() => {
    if (isStaticExport || isInsideWorkoutDomain) {
      return;
    }

    pruneWorkoutInsights().catch((err) =>
      captureBootException(err, 'WorkoutInsights.pruneOrphans')
    );
  }, [isInsideWorkoutDomain]);
}
