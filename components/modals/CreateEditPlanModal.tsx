import { ArrowDown, ArrowUp, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { SkinBox, SkinPressable, useSkinInk } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { FormFooter } from '@/components/theme/FormFooter';
import { OptionsMultiSelector } from '@/components/theme/OptionsMultiSelector/OptionsMultiSelector';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { TextInput } from '@/components/theme/TextInput';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';
import { WeekdayPicker } from '@/components/theme/WeekdayPicker';
import type { WorkoutPlanCycleType } from '@/constants/workoutPlans';
import { WorkoutPlanService } from '@/database/services/WorkoutPlanService';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useFormBaseline } from '@/hooks/useFormBaseline';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { usePlanDraft } from '@/hooks/usePlanDraft';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { useWorkoutTemplates } from '@/hooks/useWorkoutTemplates';
import { handleError } from '@/utils/handleError';
import { getWeekdayLabels } from '@/utils/workout';
import { getWorkoutIcon, WORKOUT_ICON_OPTIONS } from '@/utils/workoutIconUtils';

import { ConfirmationModal } from './ConfirmationModal';
import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';

const WORKOUT_PICKER_PAGE_SIZE = 10;

interface CreateEditPlanModalProps {
  visible: boolean;
  planId?: string;
  initialTemplateIds?: string[];
  onClose: () => void;
  onSaved?: (planId: string) => void;
}

export function CreateEditPlanModal({
  visible,
  planId,
  initialTemplateIds,
  onClose,
  onSaved,
}: CreateEditPlanModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const { closeAfterNested } = nested;
  const { t } = useTranslation();
  const theme = useTheme();
  const primaryInk = useSkinInk('primary');
  const { templates } = useWorkoutTemplates();
  const {
    name,
    description,
    cycleType,
    icon,
    members,
    savedCycleType,
    isLoading,
    loadError,
    setName,
    setDescription,
    setCycleType,
    setIcon,
    setMembers,
  } = usePlanDraft(planId, initialTemplateIds);
  const [isSaving, setIsSaving] = useState(false);
  const [nameError, setNameError] = useSubModalState<string | null>(visible, null);
  const [isCycleConfirmationVisible, setIsCycleConfirmationVisible] = useState(false);
  const [visibleWorkoutCount, setVisibleWorkoutCount] = useSubModalState(
    visible,
    WORKOUT_PICKER_PAGE_SIZE
  );
  const isDirty = useFormBaseline(
    { name, description, cycleType, icon, members },
    { ready: !isLoading, resetKeys: [visible, planId] }
  );
  const guard = useDiscardGuard({ visible, isDirty, onDiscard: closeAfterNested });

  useEffect(() => {
    if (loadError) {
      handleError(loadError, 'CreateEditPlanModal.load', {
        snackbarMessage: t('workouts.plans.loadError'),
      });
    }
  }, [loadError, t]);

  const templateOptions = useMemo(
    () =>
      templates.map((template) => ({
        id: template.id,
        label: template.name,
        description: t('workouts.plans.picker.exerciseCount', {
          count: template.exerciseCount,
        }),
        icon: getWorkoutIcon(template.icon),
        iconBgColor: theme.colors.accent.primary10,
        iconColor: theme.colors.accent.primary,
      })),
    [templates, t, theme]
  );

  const visibleTemplateOptions = useMemo(
    () => templateOptions.slice(0, visibleWorkoutCount),
    [templateOptions, visibleWorkoutCount]
  );

  const selectedTemplateIds = useMemo(() => members.map((member) => member.templateId), [members]);

  const handleSelectionChange = useCallback(
    (ids: string[]) => {
      setMembers((current) => [
        ...current.filter((member) => ids.includes(member.templateId)),
        ...ids
          .filter((id) => !current.some((member) => member.templateId === id))
          .map((templateId) => ({ templateId, weekDays: [] })),
      ]);
    },
    [setMembers]
  );

  const removeMember = useCallback(
    (templateId: string) => {
      setMembers((current) => current.filter((member) => member.templateId !== templateId));
    },
    [setMembers]
  );

  const toggleMemberDay = useCallback(
    (templateId: string, day: number) => {
      setMembers((current) =>
        current.map((member) =>
          member.templateId === templateId
            ? {
                ...member,
                weekDays: member.weekDays.includes(day)
                  ? member.weekDays.filter((candidate) => candidate !== day)
                  : [...member.weekDays, day].sort((left, right) => left - right),
              }
            : member
        )
      );
    },
    [setMembers]
  );

  const visibleMembers = useMemo(
    () =>
      members.flatMap((member) => {
        const template = templates.find((candidate) => candidate.id === member.templateId);
        return template ? [{ ...member, template }] : [];
      }),
    [members, templates]
  );

  const moveMember = useCallback(
    (templateId: string, direction: -1 | 1) => {
      const visibleIndex = visibleMembers.findIndex((member) => member.templateId === templateId);
      const neighbour = visibleMembers[visibleIndex + direction];
      if (visibleIndex < 0 || !neighbour) {
        return;
      }

      setMembers((current) => {
        const from = current.findIndex((member) => member.templateId === templateId);
        const to = current.findIndex((member) => member.templateId === neighbour.templateId);
        if (from < 0 || to < 0) {
          return current;
        }

        const next = [...current];
        [next[from], next[to]] = [next[to], next[from]];
        return next;
      });
    },
    [visibleMembers, setMembers]
  );

  const performSave = useCallback(async () => {
    if (!name.trim()) {
      setNameError(t('workouts.plans.validation.nameRequired'));
      return;
    }

    setIsSaving(true);
    try {
      const planMemberships = members.map((member, position) => ({
        templateId: member.templateId,
        position,
        weekDays: cycleType === 'weekly' ? member.weekDays : undefined,
      }));

      if (planId) {
        await WorkoutPlanService.savePlan(
          planId,
          { name, description: description || null, cycleType, icon: icon ?? null },
          planMemberships
        );
        onSaved?.(planId);
      } else {
        const created = await WorkoutPlanService.createPlan({
          name,
          description,
          cycleType,
          icon,
          memberships: planMemberships,
        });
        onSaved?.(created.id);
      }

      closeAfterNested();
    } catch (error) {
      handleError(error, 'CreateEditPlanModal.save', {
        snackbarMessage: t('workouts.plans.saveError'),
      });
    } finally {
      setIsSaving(false);
      setIsCycleConfirmationVisible(false);
    }
  }, [
    name,
    setNameError,
    t,
    members,
    cycleType,
    planId,
    description,
    icon,
    onSaved,
    closeAfterNested,
  ]);

  const handleSave = useCallback(() => {
    const hasAssignedDays = members.some((member) => member.weekDays.length > 0);
    if (savedCycleType === 'weekly' && cycleType === 'rotating' && hasAssignedDays) {
      setIsCycleConfirmationVisible(true);
      return;
    }

    void performSave();
  }, [savedCycleType, cycleType, members, performSave]);

  return (
    <FullScreenModal
      visible={visible}
      onClose={guard.requestClose}
      title={planId ? t('workouts.plans.editTitle') : t('workouts.plans.createTitle')}
      scrollable={false}
      footer={
        <FormFooter
          label={t('workouts.plans.savePlan')}
          onPress={handleSave}
          loading={isSaving}
          disabled={isSaving || isLoading}
        />
      }
    >
      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ThemedActivityIndicator size="large" color={theme.colors.accent.primary} />
        </View>
      ) : (
        <KeyboardAwareScrollView className="flex-1" bottomOffset={16}>
          <View className="gap-5 px-4 pb-32 pt-6">
            <TextInput
              label={t('workouts.plans.nameLabel')}
              value={name}
              onChangeText={(value) => {
                setName(value);
                setNameError(null);
              }}
              error={nameError}
              placeholder={t('workouts.plans.namePlaceholder')}
            />
            <TextInput
              label={t('workouts.plans.descriptionLabel')}
              value={description}
              onChangeText={setDescription}
              placeholder={t('workouts.plans.descriptionPlaceholder')}
              multiline
              numberOfLines={3}
            />
            <View className="gap-2">
              <Text className="ml-1 text-sm font-medium text-text-secondary">
                {t('workouts.plans.cycleType.label')}
              </Text>
              <SegmentedControl
                options={[
                  { label: t('workouts.plans.cycleType.weekly'), value: 'weekly' },
                  { label: t('workouts.plans.cycleType.rotating'), value: 'rotating' },
                ]}
                value={cycleType}
                onValueChange={(value) => setCycleType(value as WorkoutPlanCycleType)}
              />
            </View>
            <View className="gap-2">
              <Text className="ml-1 text-sm font-medium text-text-secondary">
                {t('workouts.plans.iconLabel')}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  {WORKOUT_ICON_OPTIONS.map((option) => {
                    const Icon = getWorkoutIcon(option.value);
                    const selected = icon === option.value;
                    return (
                      <SkinPressable
                        tone={selected ? 'primary' : 'neutral'}
                        accessibilityRole="button"
                        accessibilityLabel={t('common.a11y.chooseIcon')}
                        key={option.value}
                        onPress={() => setIcon(option.value)}
                        className={`h-12 w-12 items-center justify-center rounded-control ${selected ? 'bg-accent-primary' : 'bg-bg-primary'}`}
                      >
                        <Icon
                          size={theme.iconSize.md}
                          color={
                            selected
                              ? (primaryInk ?? theme.colors.text.onAccent)
                              : theme.colors.text.secondary
                          }
                        />
                      </SkinPressable>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
            <OptionsMultiSelector
              title={t('workouts.plans.selectorLabel')}
              options={visibleTemplateOptions}
              selectedIds={selectedTemplateIds}
              onChange={handleSelectionChange}
              hasGroups={false}
            />
            {templateOptions.length > visibleWorkoutCount ? (
              <View className="items-center">
                <Button
                  label={t('common.loadMore')}
                  variant="outline"
                  size="sm"
                  width="auto"
                  onPress={() =>
                    setVisibleWorkoutCount((current) => current + WORKOUT_PICKER_PAGE_SIZE)
                  }
                />
              </View>
            ) : null}
            <View className="gap-3">
              <Text className="ml-1 text-sm font-medium text-text-secondary">
                {t('workouts.plans.membersLabel')}
              </Text>
              {visibleMembers.length === 0 ? (
                <Text className="ml-1 text-xs text-text-tertiary">
                  {t('workouts.plans.membersEmpty')}
                </Text>
              ) : null}
              {visibleMembers.map((member, index) => (
                <SkinBox key={member.templateId} className="gap-3 rounded-card bg-bg-card p-4">
                  <View className="flex-row items-center gap-2">
                    <Text className="min-w-0 flex-1 font-semibold text-text-primary">
                      {member.template.name}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('common.a11y.moveUp')}
                      onPress={() => moveMember(member.templateId, -1)}
                      disabled={index === 0}
                      className="p-2"
                    >
                      <ArrowUp
                        size={theme.iconSize.sm}
                        color={
                          index === 0 ? theme.colors.text.tertiary : theme.colors.text.secondary
                        }
                      />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('common.a11y.moveDown')}
                      onPress={() => moveMember(member.templateId, 1)}
                      disabled={index === visibleMembers.length - 1}
                      className="p-2"
                    >
                      <ArrowDown
                        size={theme.iconSize.sm}
                        color={
                          index === visibleMembers.length - 1
                            ? theme.colors.text.tertiary
                            : theme.colors.text.secondary
                        }
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => removeMember(member.templateId)}
                      className="p-2"
                      accessibilityRole="button"
                      accessibilityLabel={t('workouts.plans.removeMember')}
                    >
                      <X size={theme.iconSize.sm} color={theme.colors.status.error} />
                    </Pressable>
                  </View>
                  {cycleType === 'weekly' ? (
                    <>
                      <WeekdayPicker
                        days={getWeekdayLabels()}
                        selectedDays={member.weekDays}
                        onToggleDay={(day) => toggleMemberDay(member.templateId, day)}
                      />
                      {member.weekDays.length === 0 ? (
                        <Text className="text-xs text-status-warning">
                          {t('workouts.plans.unscheduled')}
                        </Text>
                      ) : null}
                    </>
                  ) : null}
                </SkinBox>
              ))}
            </View>
          </View>
        </KeyboardAwareScrollView>
      )}
      <NestedModalScope closer={nested}>
        <DiscardChangesModal {...guard.confirmationProps} />
        <ConfirmationModal
          visible={isCycleConfirmationVisible}
          onClose={() => setIsCycleConfirmationVisible(false)}
          onConfirm={performSave}
          title={t('workouts.plans.schedule.clearTitle')}
          message={t('workouts.plans.schedule.clearMessage')}
          confirmLabel={t('workouts.plans.schedule.clearConfirm')}
          isLoading={isSaving}
        />
      </NestedModalScope>
    </FullScreenModal>
  );
}
