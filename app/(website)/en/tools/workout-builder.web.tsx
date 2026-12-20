import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ToolLayout } from '@/components/website/tools/ToolLayout';
import {
  countExercises,
  starterDraft,
  STARTERS,
} from '@/components/website/tools/workoutBuilderModel';
import { INPUT_BORDER } from '@/components/website/websiteColors';
import { fixedMetadataFor } from '@/components/website/websiteMetadata';
import { useWorkoutBuilderDraft } from '@/components/website/workoutBuilder/useWorkoutBuilderDraft';
import WorkoutBuilderEditor from '@/components/website/WorkoutBuilderEditor.web';
import WorkoutBuilderHandoff from '@/components/website/WorkoutBuilderHandoff.web';
import { getWorkoutBuilderCatalogue } from '@/utils/workoutBuilder/catalogue';
import {
  createWorkoutBuilderDraft,
  type WorkoutBuilderDraft,
} from '@/utils/workoutBuilder/contract';

const HANDOFF_ID = 'send-workout';

export default function WorkoutBuilderPage() {
  const { t } = useTranslation();
  const { draft, ready, storageAvailable, setDraft } = useWorkoutBuilderDraft();
  const [undo, setUndo] = useState<WorkoutBuilderDraft | null>(null);
  const catalogue = useMemo(() => getWorkoutBuilderCatalogue(), []);
  const hasExercises = countExercises(draft) > 0;

  let draftStatus = t('websiteToolWorkoutBuilder.draft.saved');
  if (!ready) {
    draftStatus = t('websiteToolWorkoutBuilder.draft.loading');
  } else if (!storageAvailable) {
    draftStatus = t('websiteToolWorkoutBuilder.draft.unavailable');
  }

  const replaceDraft = (next: WorkoutBuilderDraft) => {
    setUndo(draft);
    setDraft(next);
  };

  return (
    <ToolLayout
      routeKey="toolWorkoutBuilder"
      title={t('websiteToolWorkoutBuilder.title')}
      intro={t('websiteToolWorkoutBuilder.intro')}
      wide
      action={
        <a
          href={`#${HANDOFF_ID}`}
          className="site-key site-tone-primary rounded-control bg-accent-bright px-4 py-3 text-sm font-bold text-text-on-accent"
        >
          {t('websiteToolWorkoutBuilder.sendToPhone')}
        </a>
      }
    >
      <div
        className="site-card mb-5 flex flex-wrap items-center justify-between gap-3 rounded-card border p-4"
        style={{ borderColor: INPUT_BORDER }}
      >
        <p className="text-sm text-text-secondary" role="status">
          {draftStatus}
        </p>
        <div className="flex flex-wrap gap-3">
          {undo ? (
            <button
              type="button"
              className="text-sm font-semibold text-accent-primary underline"
              onClick={() => {
                setDraft(undo);
                setUndo(null);
              }}
            >
              {t('websiteToolWorkoutBuilder.draft.undo')}
            </button>
          ) : null}
          {hasExercises ? (
            <button
              type="button"
              className="text-sm font-semibold text-text-primary underline"
              onClick={() => replaceDraft(createWorkoutBuilderDraft())}
            >
              {t('websiteToolWorkoutBuilder.draft.startNew')}
            </button>
          ) : null}
        </div>
        {!hasExercises && ready ? (
          <div className="flex w-full flex-wrap items-center gap-2">
            <span className="mr-1 text-sm font-semibold text-text-primary">
              {t('websiteToolWorkoutBuilder.draft.startFrom')}
            </span>
            {STARTERS.map((starter) => (
              <button
                key={starter.titleKey}
                type="button"
                className="site-card rounded-control border px-3 py-2 text-sm text-text-primary hover:border-accent-primary"
                style={{ borderColor: INPUT_BORDER }}
                onClick={() => replaceDraft(starterDraft(starter, catalogue, t))}
              >
                {t(starter.titleKey)}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {ready ? (
        <WorkoutBuilderEditor
          draft={draft}
          onDraftChange={(next) => {
            setDraft(next);
            setUndo(null);
          }}
          exercises={catalogue}
        />
      ) : null}
      <section
        id={HANDOFF_ID}
        className="mt-8 scroll-mt-24"
        aria-label={t('websiteToolWorkoutBuilder.sendRegion')}
      >
        {ready ? <WorkoutBuilderHandoff draft={draft} /> : null}
      </section>
    </ToolLayout>
  );
}

export const generateMetadata = fixedMetadataFor('toolWorkoutBuilder');
