import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useEffect, useState } from 'react';

import type { WorkoutPlanCycleType } from '@/constants/workoutPlans';
import { WorkoutPlanService } from '@/database/services/WorkoutPlanService';

export interface PlanMemberDraft {
  templateId: string;
  weekDays: number[];
}

export interface PlanDraft {
  name: string;
  description: string;
  cycleType: WorkoutPlanCycleType;
  icon?: string;
  members: PlanMemberDraft[];
  savedCycleType?: WorkoutPlanCycleType;
  isLoading: boolean;
  loadError?: unknown;
  setName: (name: string) => void;
  setDescription: (description: string) => void;
  setCycleType: (cycleType: WorkoutPlanCycleType) => void;
  setIcon: (icon: string | undefined) => void;
  setMembers: (update: (current: PlanMemberDraft[]) => PlanMemberDraft[]) => void;
}

export function usePlanDraft(planId?: string, initialTemplateIds?: string[]): PlanDraft {
  const [seedTemplateIds] = useState(initialTemplateIds);
  const seededMembers = () =>
    (seedTemplateIds ?? []).map((templateId) => ({ templateId, weekDays: [] }));
  const [name, setName] = useKeyedState<string>(
    (previous) => (previous === undefined || !planId ? '' : previous.value),
    [planId]
  );
  const [description, setDescription] = useKeyedState<string>(
    (previous) => (previous === undefined || !planId ? '' : previous.value),
    [planId]
  );
  const [cycleType, setCycleType] = useKeyedState<WorkoutPlanCycleType>(
    (previous) => (previous === undefined || !planId ? 'weekly' : previous.value),
    [planId]
  );
  const [icon, setIcon] = useKeyedState<string | undefined>(
    (previous) => (previous === undefined || !planId ? undefined : previous.value),
    [planId]
  );
  const [members, setMembers] = useKeyedState<PlanMemberDraft[]>(
    (previous) => {
      if (previous === undefined) {
        return planId ? [] : seededMembers();
      }

      return planId ? previous.value : seededMembers();
    },
    [planId]
  );
  const [savedCycleType, setSavedCycleType] = useKeyedState<undefined | WorkoutPlanCycleType>(
    (previous) => (previous === undefined || !planId ? undefined : previous.value),
    [planId]
  );
  const [isLoading, setIsLoading] = useKeyedState(() => Boolean(planId), [planId]);
  const [loadError, setLoadError] = useKeyedState<unknown>(() => undefined, [planId]);

  useEffect(() => {
    if (!planId) {
      return;
    }

    let cancelled = false;
    WorkoutPlanService.getPlanSnapshot(planId)
      .then((snapshot) => {
        if (cancelled) {
          return;
        }

        setName(snapshot?.plan.name ?? '');
        setDescription(snapshot?.plan.description ?? '');
        setCycleType(snapshot?.plan.cycleType ?? 'weekly');
        setIcon(snapshot?.plan.icon);
        setSavedCycleType(snapshot?.plan.cycleType);
        setMembers(
          [...(snapshot?.memberships ?? [])]
            .sort((left, right) => left.position - right.position)
            .map((membership) => ({
              templateId: membership.templateId,
              weekDays: membership.weekDays ?? [],
            }))
        );
        setIsLoading(false);
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        setLoadError(error);
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    planId,
    setCycleType,
    setDescription,
    setIcon,
    setIsLoading,
    setLoadError,
    setMembers,
    setName,
    setSavedCycleType,
  ]);

  return {
    cycleType,
    description,
    icon,
    isLoading,
    loadError,
    members,
    name,
    savedCycleType,
    setCycleType,
    setDescription,
    setIcon,
    setMembers,
    setName,
  };
}
