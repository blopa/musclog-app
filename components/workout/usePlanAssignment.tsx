import { type ReactNode, useCallback, useMemo, useState } from 'react';

import { CreateEditPlanModal } from '@/components/modals/CreateEditPlanModal';
import { WorkoutPlanPickerModal } from '@/components/modals/WorkoutPlanPickerModal';
import type WorkoutPlan from '@/database/models/WorkoutPlan';
import { useWorkoutPlans } from '@/hooks/useWorkoutPlans';
import { filterWorkoutPlans } from '@/utils/workoutPlanGrouping';

interface PlanAssignmentOptions {
  onConfirm: (planIds: string[]) => boolean | Promise<boolean | void> | void;
  selectedPlanIds?: string[];
  onChange?: (planIds: string[]) => void;
  templateId?: string;
}

interface PlanAssignment {
  plans: WorkoutPlan[];
  openPicker: (initialPlanIds?: readonly string[]) => void;
  modals: ReactNode;
}

export function usePlanAssignment({
  onConfirm,
  selectedPlanIds,
  onChange,
  templateId,
}: PlanAssignmentOptions): PlanAssignment {
  const { plans: allPlans } = useWorkoutPlans();
  const plans = useMemo(() => filterWorkoutPlans(allPlans, 'active'), [allPlans]);
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [isEditorVisible, setIsEditorVisible] = useState(false);
  const [draftPlanIds, setDraftPlanIds] = useState<string[]>(selectedPlanIds ?? []);

  const openPicker = useCallback(
    (initialPlanIds: readonly string[] = selectedPlanIds ?? []) => {
      setDraftPlanIds([...initialPlanIds]);
      setIsPickerVisible(true);
    },
    [selectedPlanIds]
  );

  const handleConfirm = useCallback(async () => {
    const committed = await Promise.resolve()
      .then(() => onConfirm(draftPlanIds))
      .then((result) => result !== false)
      .catch(() => false);

    if (!committed) {
      return;
    }

    onChange?.(draftPlanIds);
    setIsPickerVisible(false);
  }, [draftPlanIds, onChange, onConfirm]);

  const handlePlanCreated = useCallback(
    (createdPlanId: string) => {
      onChange?.([...new Set([...(selectedPlanIds ?? []), createdPlanId])]);
      setIsEditorVisible(false);
    },
    [onChange, selectedPlanIds]
  );

  return {
    openPicker,
    plans,
    modals: (
      <>
        <WorkoutPlanPickerModal
          visible={isPickerVisible}
          plans={plans}
          selectedPlanIds={draftPlanIds}
          onChange={setDraftPlanIds}
          onClose={() => setIsPickerVisible(false)}
          onSave={handleConfirm}
          onCreatePlan={() => {
            setIsPickerVisible(false);
            setIsEditorVisible(true);
          }}
        />
        {isEditorVisible ? (
          <CreateEditPlanModal
            visible={true}
            initialTemplateIds={templateId ? [templateId] : undefined}
            onClose={() => setIsEditorVisible(false)}
            onSaved={handlePlanCreated}
          />
        ) : null}
      </>
    ),
  };
}
