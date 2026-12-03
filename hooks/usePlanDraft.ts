import { useEffect, useState } from 'react';

import type { WorkoutPlanCycleType } from '@/constants/workoutPlans';
import { WorkoutPlanService } from '@/database/services/WorkoutPlanService';
import { useOnChange } from '@/hooks/useOnChange';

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
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [cycleType, setCycleType] = useState<WorkoutPlanCycleType>('weekly');
  const [icon, setIcon] = useState<string | undefined>();
  const [members, setMembers] = useState<PlanMemberDraft[]>(() =>
    planId ? [] : (seedTemplateIds ?? []).map((templateId) => ({ templateId, weekDays: [] }))
  );
  const [savedCycleType, setSavedCycleType] = useState<undefined | WorkoutPlanCycleType>();
  const [isLoading, setIsLoading] = useState(Boolean(planId));
  const [loadError, setLoadError] = useState<unknown>();

  useOnChange(planId, (_previous, nextPlanId) => {
    if (!nextPlanId) {
      setName('');
      setDescription('');
      setCycleType('weekly');
      setIcon(undefined);
      setSavedCycleType(undefined);
      setLoadError(undefined);
      setMembers((seedTemplateIds ?? []).map((templateId) => ({ templateId, weekDays: [] })));
      setIsLoading(false);
      return;
    }

    setLoadError(undefined);
    setIsLoading(true);
  });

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
  }, [planId]);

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
