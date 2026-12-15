import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  Footprints,
  History,
  Layers3,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Share2,
  Target,
  Trash2,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { intentionNeedsCloudAi } from '@/components/coach/coachIntentions';
import ConfettiOverlay from '@/components/ConfettiOverlay';
import { FilterTabs } from '@/components/FilterTabs';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { BrowseTemplatesModal, getRawTemplateById } from '@/components/modals/BrowseTemplatesModal';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { CreateEditPlanModal } from '@/components/modals/CreateEditPlanModal';
import CreateWorkoutModal from '@/components/modals/CreateWorkoutModal';
import { CreateWorkoutOptionsModal } from '@/components/modals/CreateWorkoutOptionsModal';
import { ExternalWorkoutPlanModal } from '@/components/modals/ExternalWorkoutPlanModal';
import { GenerateWorkoutWithAiModal } from '@/components/modals/GenerateWorkoutWithAiModal';
import GoalsManagementModal from '@/components/modals/GoalsManagementModal';
import { LogCardioModal } from '@/components/modals/LogCardioModal';
import PastWorkoutsHistoryModal from '@/components/modals/PastWorkoutsHistoryModal';
import { WorkoutSessionHistoryModal } from '@/components/modals/WorkoutSessionHistoryModal';
import { WorkoutShareSheet, type WorkoutShareTarget } from '@/components/modals/WorkoutShareSheet';
import { IconButton } from '@/components/theme/IconButton';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { TextInput } from '@/components/theme/TextInput';
import { WeeklyReviewCard } from '@/components/WeeklyReviewCard';
import { usePlanAssignment } from '@/components/workout/usePlanAssignment';
import { WorkoutLibraryContent } from '@/components/workout/WorkoutLibraryContent';
import { WorkoutReminderExplainerSheet } from '@/components/workout/WorkoutReminderExplainerSheet';
import { WorkoutTodayCard } from '@/components/workout/WorkoutTodayCard';
import { WorkoutDetailsMenu } from '@/components/WorkoutDetailsMenu';
import { GENERATE_MY_WORKOUTS } from '@/constants/chat';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { useSnackbar } from '@/context/SnackbarContext';
import { WorkoutLog } from '@/database';
import { WorkoutPlanService } from '@/database/services/WorkoutPlanService';
import { ActiveWorkoutExistsError, WorkoutService } from '@/database/services/WorkoutService';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useIncomingOpenLink } from '@/hooks/useOpenLinkHandler';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useWorkoutPlans } from '@/hooks/useWorkoutPlans';
import { useWorkoutsVoiceActions } from '@/hooks/useWorkoutsVoiceActions';
import { useWorkoutTemplateDetails } from '@/hooks/useWorkoutTemplateDetails';
import { useWorkoutTemplates } from '@/hooks/useWorkoutTemplates';
import { clearActiveWorkoutLogId } from '@/utils/activeWorkoutStorage';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { runWithUndo } from '@/utils/undoSnackbar';
import { parseWorkoutReminderParams } from '@/utils/workoutReminderExplainer';

interface PreviewTarget {
  templateId: string;
  planId?: string;
}

export default function WorkoutsScreen() {
  const theme = useTheme();
  const { i18n, t } = useTranslation();
  const { triggerConfetti, showConfetti } = useConfettiTrigger();
  const router = useRouter();
  const params = useLocalSearchParams<{
    previewTemplateId?: string;
    reminderTemplateId?: string;
    reminderDay?: string;
    reminderTime?: string;
    reminderLead?: string;
    reminderPlan?: string;
  }>();
  const { aiProvider, isAiConfigured } = useSettings();
  const canGenerateWithAi =
    isAiConfigured && !intentionNeedsCloudAi(GENERATE_MY_WORKOUTS, aiProvider ?? '');
  const [previewTarget, setPreviewTarget] = useKeyedState<PreviewTarget | null>(
    (previous) => {
      const id = params.previewTemplateId?.trim();
      return id ? { templateId: id } : (previous?.value ?? null);
    },
    [params.previewTemplateId]
  );
  const previewTemplateId = previewTarget?.templateId ?? null;

  const reminderContext = parseWorkoutReminderParams(params);
  const [explainedReminder, setExplainedReminder] = useKeyedState<
    ReturnType<typeof parseWorkoutReminderParams>
  >((previous) => reminderContext ?? previous?.value ?? null, [params.reminderTemplateId]);

  const closeReminderExplainer = () => {
    setExplainedReminder(null);
    if (params.reminderTemplateId) {
      router.setParams({
        reminderTemplateId: undefined,
        reminderDay: undefined,
        reminderTime: undefined,
        reminderLead: undefined,
        reminderPlan: undefined,
      });
    }
  };

  const FILTER_TABS = [
    { id: 'all', label: t('workouts.filters.all') },
    { id: 'strength', label: t('workouts.filters.strength') },
    { id: 'cardio', label: t('workouts.filters.cardio') },
    { id: 'flexibility', label: t('workouts.filters.flexibility') },
    { id: 'archived', label: t('workouts.filters.archived') },
  ];
  const [activeFilter, setActiveFilter] = useState('all');
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  const [isScreenMenuVisible, setIsScreenMenuVisible] = useState(false);
  const [selectedWorkoutName, setSelectedWorkoutName] = useState<string>('');
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string>('');
  const [isCreateOptionsVisible, setIsCreateOptionsVisible] = useState(false);
  const [isCreateWorkoutModalVisible, setIsCreateWorkoutModalVisible] = useState(false);
  const [isGoalsManagementModalVisible, setIsGoalsManagementModalVisible] = useState(false);
  const [isLogCardioVisible, setIsLogCardioVisible] = useState(false);
  const [isWorkoutHistoryVisible, setIsWorkoutHistoryVisible] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | undefined>(undefined);
  const [isBrowseTemplatesVisible, setIsBrowseTemplatesVisible] = useState(false);
  const [isGenerateWithAiModalVisible, setIsGenerateWithAiModalVisible] = useState(false);
  const [isExternalPlanVisible, setIsExternalPlanVisible] = useState(false);
  const showExternalPlan = useCallback(() => setIsExternalPlanVisible(true), []);
  const { incoming: incomingPlan, clearIncoming: clearIncomingPlan } = useIncomingOpenLink(
    'workout',
    showExternalPlan
  );
  const [isCreateFromTemplateConfirmationVisible, setIsCreateFromTemplateConfirmationVisible] =
    useState(false);
  const [isCreatingWorkoutsFromTemplate, setIsCreatingWorkoutsFromTemplate] = useState(false);
  const [selectedRawTemplate, setSelectedRawTemplate] = useState<{
    templateId: string;
    title: string;
  } | null>(null);
  const isPreviewModalVisible = previewTemplateId !== null;
  const [searchQuery, setSearchQuery] = useState('');
  const [interruptedWorkoutLog, setInterruptedWorkoutLog] = useState<WorkoutLog | null>(null);
  const [isDiscardInterruptedConfirmVisible, setIsDiscardInterruptedConfirmVisible] =
    useState(false);
  const [isDiscardingInterrupted, setIsDiscardingInterrupted] = useState(false);
  const [todayCardRefreshKey, setTodayCardRefreshKey] = useState(0);
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({});
  const [editingPlanId, setEditingPlanId] = useState<string | undefined>();
  const [isPlanEditorVisible, setIsPlanEditorVisible] = useState(false);
  const [isPlanMenuVisible, setIsPlanMenuVisible] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [isDeletePlanConfirmationVisible, setIsDeletePlanConfirmationVisible] = useState(false);
  const [isDeletingPlan, setIsDeletingPlan] = useState(false);
  const [shareTarget, setShareTarget] = useState<WorkoutShareTarget | null>(null);

  useFocusEffect(
    useCallback(() => {
      inBackground(
        WorkoutService.getActiveWorkout().then(setInterruptedWorkoutLog),
        'WorkoutsScreen.getActiveWorkout'
      );
    }, [])
  );

  const { showSnackbar } = useSnackbar();

  const handleActiveWorkoutExists = useCallback(() => {
    showSnackbar('error', t('workouts.interruptedSession.alreadyActive'));
    inBackground(
      WorkoutService.getActiveWorkout().then(setInterruptedWorkoutLog),
      'WorkoutsScreen.getActiveWorkout'
    );
  }, [showSnackbar, t]);

  const handleArchiveWorkout = useCallback(
    async (templateId: string) => {
      await runWithUndo({
        run: () => WorkoutTemplateService.archiveTemplate(templateId),
        errorMessage: t('workouts.archiveError'),
        errorContext: 'workouts.archiveTemplate',
        message: t('workouts.archiveSuccess'),
        undo: () => WorkoutTemplateService.unarchiveTemplate(templateId),
        undoContext: 'workouts.unarchive',
      });
    },
    [t]
  );

  const handleUnarchiveWorkout = useCallback(
    async (templateId: string) => {
      await runWithUndo({
        run: () => WorkoutTemplateService.unarchiveTemplate(templateId),
        errorMessage: t('workouts.unarchiveError'),
        errorContext: 'workouts.unarchiveTemplate',
        message: t('workouts.unarchiveSuccess'),
        undo: () => WorkoutTemplateService.archiveTemplate(templateId),
        undoContext: 'workouts.rearchive',
      });
    },
    [t]
  );

  const handleDeleteWorkout = useCallback(
    async (templateId: string) => {
      const deleted = await runWithUndo({
        run: () => WorkoutTemplateService.deleteTemplate(templateId),
        errorMessage: t('workouts.deleteError'),
        errorContext: 'workouts.deleteTemplate',
        message: t('workouts.deleteSuccess'),
        undo: () => WorkoutTemplateService.restoreTemplate(templateId),
        undoContext: 'workouts.restoreTemplate',
      });
      if (deleted) {
        confirmHaptic();
      }
    },
    [t]
  );

  const {
    template: previewTemplate,
    templateSets: previewTemplateSets,
    templateExercises: previewTemplateExercises,
    exercises: previewExercises,
    isLoading: isLoadingPreview,
  } = useWorkoutTemplateDetails(previewTemplateId);

  useWorkoutsVoiceActions({
    openPreview: (templateId, planId) => setPreviewTarget({ planId, templateId }),
    isPreviewOpen: isPreviewModalVisible,
  });

  const { templates, isLoading, error } = useWorkoutTemplates({
    scope: activeFilter === 'archived' ? 'archived' : 'active',
  });
  const { plans, memberships, isLoading: isLoadingPlans } = useWorkoutPlans();
  const isLoadingScreen = isLoading || isLoadingPlans;

  const handleStartWorkout = useCallback(
    async (templateId: string, planId?: string) => {
      try {
        const workoutLog = await WorkoutService.startWorkoutFromTemplate(templateId, planId);
        router.navigate(`/app/workout/workout-session?workoutLogId=${workoutLog.id}`);
        triggerConfetti(ConfettiActivity.FIRST_WORKOUT_CREATED);
      } catch (err) {
        if (err instanceof ActiveWorkoutExistsError) {
          handleActiveWorkoutExists();
          return;
        }

        handleError(err, 'workouts.handleStartWorkout', {
          snackbarMessage: t('errors.somethingWentWrong'),
        });
      }
    },
    [handleActiveWorkoutExists, router, t, triggerConfetti]
  );

  const handleStartFreeTraining = async () => {
    try {
      const workoutLog = await WorkoutService.startFreeWorkout(t('freeTraining.workoutName'));
      setIsCreateOptionsVisible(false);
      router.navigate(`/app/workout/workout-session?workoutLogId=${workoutLog.id}`);
    } catch (err) {
      if (err instanceof ActiveWorkoutExistsError) {
        setIsCreateOptionsVisible(false);
        handleActiveWorkoutExists();
        return;
      }

      console.error('Error starting free workout:', err);
      showSnackbar('error', err instanceof Error ? err.message : t('common.error'));
    }
  };

  const [menuPlanId, setMenuPlanId] = useState<string | undefined>();
  const openWorkoutMenu = useCallback(
    (templateId: string, workoutName: string, planId?: string) => {
      setSelectedWorkoutName(workoutName);
      setSelectedWorkoutId(templateId);
      setMenuPlanId(planId);
      setIsMenuVisible(true);
    },
    []
  );

  const toggleAccordion = useCallback((id: string) => {
    setOpenAccordions((current) => ({ ...current, [id]: !(current[id] ?? true) }));
  }, []);

  const handlePreviewWorkout = (templateId: string, planId?: string) => {
    const templateMetadata = templates.find((t) => t.id === templateId);
    if (!templateMetadata) {
      showSnackbar('error', t('common.error'));
      return;
    }

    setIsMenuVisible(false);
    setPreviewTarget({ planId, templateId });
  };

  const handleStartWorkoutFromPreview = async () => {
    if (!previewTarget) {
      return;
    }

    const { planId, templateId } = previewTarget;
    setPreviewTarget(null);
    try {
      await handleStartWorkout(templateId, planId);
    } catch (err) {
      console.error('Error starting workout from preview:', err);
      showSnackbar('error', t('common.error'));
    }
  };

  const planAssignment = usePlanAssignment({
    onConfirm: async (planIds) => {
      if (!selectedWorkoutId) {
        return false;
      }

      try {
        await WorkoutPlanService.setTemplatePlans(selectedWorkoutId, planIds);
        return true;
      } catch (error) {
        handleError(error, 'workouts.setTemplatePlans', {
          snackbarMessage: t('workouts.plans.saveError'),
        });
        return false;
      }
    },
    templateId: selectedWorkoutId || undefined,
  });

  return (
    <MasterLayout>
      <ScreenHeader
        title={t('workouts.title')}
        destination="workouts"
        lockArea="workout"
        actions={
          <IconButton
            icon={MoreVertical}
            variant="header"
            color={theme.colors.text.secondary}
            onPress={() => setIsScreenMenuVisible(true)}
            accessibilityLabel={t('workouts.title')}
          />
        }
      />
      <AreaLockGate area="workout">
        {showConfetti ? <ConfettiOverlay pose="lifting" /> : null}
        <View className="flex-1">
          <KeyboardAwareScrollView
            className="flex-1"
            showsVerticalScrollIndicator={false}
            bottomOffset={16}
          >
            <View className="px-4 py-6">
              <View className="mb-4 gap-3">
                <WorkoutTodayCard
                  onDiscard={() => setIsDiscardInterruptedConfirmVisible(true)}
                  refreshKey={todayCardRefreshKey}
                  onStartEmpty={handleStartFreeTraining}
                  onPreview={(templateId, planId) => setPreviewTarget({ templateId, planId })}
                />
                <WeeklyReviewCard compact />
              </View>
              <FilterTabs
                tabs={FILTER_TABS}
                activeTab={activeFilter}
                onTabChange={setActiveFilter}
                showContainer={false}
                scrollViewContentContainerStyle={{ paddingHorizontal: 0 }}
              />
              <View className="mt-3">
                <TextInput
                  label=""
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={t('workouts.searchPlaceholder')}
                  icon={<Search size={theme.iconSize.lg} color={theme.colors.text.tertiary} />}
                />
              </View>
            </View>

            <View className="mx-4 mb-8 gap-4">
              <WorkoutLibraryContent
                activeFilter={activeFilter}
                error={error}
                isLoading={isLoadingScreen}
                memberships={memberships}
                openAccordions={openAccordions}
                plans={plans}
                searchQuery={searchQuery}
                templates={templates}
                onArchiveWorkout={handleArchiveWorkout}
                onUnarchiveWorkout={handleUnarchiveWorkout}
                onClearSearch={() => setSearchQuery('')}
                onCreateWorkout={() => setIsCreateOptionsVisible(true)}
                onOpenPlanMenu={(planId) => {
                  setSelectedPlanId(planId);
                  setIsPlanMenuVisible(true);
                }}
                onOpenWorkoutMenu={openWorkoutMenu}
                onStartWorkout={handleStartWorkout}
                onPreviewWorkout={handlePreviewWorkout}
                onToggleAccordion={toggleAccordion}
              />
            </View>
            <View className="h-32" />
          </KeyboardAwareScrollView>
        </View>

        <WorkoutDetailsMenu
          visible={isMenuVisible}
          onClose={() => setIsMenuVisible(false)}
          workoutName={selectedWorkoutName}
          onEdit={() => {
            if (selectedWorkoutId) {
              setEditingTemplateId(selectedWorkoutId);
              setIsCreateWorkoutModalVisible(true);
              setIsMenuVisible(false);
            } else {
              console.error('Cannot edit workout: No workout ID selected');
              setIsMenuVisible(false);
            }
          }}
          onDuplicate={async () => {
            if (!selectedWorkoutId) {
              console.error('Cannot duplicate workout: No workout ID selected');
              setIsMenuVisible(false);
              return;
            }

            try {
              const newTemplate = await WorkoutTemplateService.duplicateTemplate(selectedWorkoutId);
              setEditingTemplateId(newTemplate.id);
              setIsCreateWorkoutModalVisible(true);
              setIsMenuVisible(false);
            } catch (err) {
              console.error('Error duplicating workout:', err);
              showSnackbar('error', t('workouts.duplicateError'));
            }
          }}
          onShare={() => {
            setIsMenuVisible(false);
            if (selectedWorkoutId) {
              setShareTarget({ kind: 'workout', id: selectedWorkoutId, name: selectedWorkoutName });
            }
          }}
          onArchive={
            activeFilter !== 'archived'
              ? () => {
                  setIsMenuVisible(false);
                  if (selectedWorkoutId) {
                    void handleArchiveWorkout(selectedWorkoutId);
                  }
                }
              : undefined
          }
          onUnarchive={
            activeFilter === 'archived'
              ? () => {
                  setIsMenuVisible(false);
                  if (selectedWorkoutId) {
                    void handleUnarchiveWorkout(selectedWorkoutId);
                  }
                }
              : undefined
          }
          onDelete={() => {
            setIsMenuVisible(false);
            if (selectedWorkoutId) {
              void handleDeleteWorkout(selectedWorkoutId);
            }
          }}
          onPreview={() => {
            if (selectedWorkoutId) {
              handlePreviewWorkout(selectedWorkoutId, menuPlanId);
            }
          }}
          onAddToPlan={() => {
            if (!selectedWorkoutId) {
              return;
            }

            setIsMenuVisible(false);
            planAssignment.openPicker(
              memberships
                .filter((membership) => membership.templateId === selectedWorkoutId)
                .map((membership) => membership.planId)
            );
          }}
        />
        <CreateWorkoutOptionsModal
          visible={isCreateOptionsVisible}
          onClose={() => setIsCreateOptionsVisible(false)}
          isAiEnabled={canGenerateWithAi}
          onStartFreeTraining={handleStartFreeTraining}
          onGenerateWithAi={() => {
            setIsCreateOptionsVisible(false);
            setIsGenerateWithAiModalVisible(true);
          }}
          onBuildWithExternalAi={() => {
            setIsCreateOptionsVisible(false);
            setIsExternalPlanVisible(true);
          }}
          onCreateEmptyTemplate={() => {
            setIsCreateOptionsVisible(false);
            setEditingTemplateId(undefined);
            setIsCreateWorkoutModalVisible(true);
          }}
          onBrowseTemplates={() => {
            setIsCreateOptionsVisible(false);
            setIsBrowseTemplatesVisible(true);
          }}
        />
        {isCreateWorkoutModalVisible ? (
          <CreateWorkoutModal
            visible={true}
            onClose={() => {
              setIsCreateWorkoutModalVisible(false);
              setEditingTemplateId(undefined);
            }}
            templateId={editingTemplateId}
          />
        ) : null}
        <ExternalWorkoutPlanModal
          visible={isExternalPlanVisible}
          onClose={() => {
            setIsExternalPlanVisible(false);
            clearIncomingPlan();
          }}
          incoming={incomingPlan}
        />
        <GenerateWorkoutWithAiModal
          visible={isGenerateWithAiModalVisible}
          onClose={() => setIsGenerateWithAiModalVisible(false)}
        />
        <BrowseTemplatesModal
          visible={isBrowseTemplatesVisible}
          onClose={() => setIsBrowseTemplatesVisible(false)}
          onTemplateSelect={(template) => {
            const rawTemplate = getRawTemplateById(
              template.id,
              i18n.resolvedLanguage ?? i18n.language
            );
            if (rawTemplate) {
              setSelectedRawTemplate({ templateId: template.id, title: template.title });
              setIsCreateFromTemplateConfirmationVisible(true);
            } else {
              console.error('Could not find raw template data for:', template.id);
              setIsBrowseTemplatesVisible(false);
            }
          }}
        >
          <ConfirmationModal
            visible={isCreateFromTemplateConfirmationVisible ? !!selectedRawTemplate : false}
            onClose={() => {
              setIsCreateFromTemplateConfirmationVisible(false);
              setSelectedRawTemplate(null);
            }}
            onConfirm={async () => {
              if (!selectedRawTemplate) {
                return;
              }

              setIsCreatingWorkoutsFromTemplate(true);
              await flushLoadingPaint();

              try {
                const rawTemplate = getRawTemplateById(
                  selectedRawTemplate.templateId,
                  i18n.resolvedLanguage ?? i18n.language
                );
                if (!rawTemplate) {
                  console.error('Could not find raw template data');
                  setIsCreatingWorkoutsFromTemplate(false);
                  return;
                }

                await WorkoutTemplateService.createWorkoutsFromJsonTemplate(rawTemplate);
                confirmHaptic();
                setIsBrowseTemplatesVisible(false);
              } catch (error) {
                console.error('Error creating workouts from template:', error);
                showSnackbar('error', t('common.error'));
              } finally {
                setIsCreatingWorkoutsFromTemplate(false);
              }
            }}
            title={t('workouts.createFromTemplate.title')}
            message={t('workouts.createFromTemplate.message')}
            confirmLabel={t('workouts.createFromTemplate.confirm')}
            cancelLabel={t('workouts.createFromTemplate.cancel')}
            isLoading={isCreatingWorkoutsFromTemplate}
          />
        </BrowseTemplatesModal>
        <ConfirmationModal
          visible={isDiscardInterruptedConfirmVisible}
          onClose={() => setIsDiscardInterruptedConfirmVisible(false)}
          onConfirm={async () => {
            if (!interruptedWorkoutLog) {
              return;
            }

            setIsDiscardingInterrupted(true);
            try {
              await clearActiveWorkoutLogId();
              await WorkoutService.deleteWorkoutLog(interruptedWorkoutLog.id);
              setInterruptedWorkoutLog(null);
              setTodayCardRefreshKey((key) => key + 1);
            } catch (err) {
              console.error('Error discarding interrupted workout:', err);
              handleError(err, 'workouts.discardInterrupted');
              showSnackbar('error', t('errors.somethingWentWrong'));
            } finally {
              setIsDiscardingInterrupted(false);
              setIsDiscardInterruptedConfirmVisible(false);
            }
          }}
          title={t('workouts.interruptedSession.discardConfirmTitle')}
          message={t('workouts.interruptedSession.discardConfirmMessage')}
          confirmLabel={t('workouts.interruptedSession.discardConfirm')}
          cancelLabel={t('workouts.interruptedSession.discardCancel')}
          variant="destructive"
          isLoading={isDiscardingInterrupted}
        />

        <BottomPopUpMenu
          visible={isPlanMenuVisible}
          onClose={() => setIsPlanMenuVisible(false)}
          title={
            plans.find((plan) => plan.id === selectedPlanId)?.name ?? t('workouts.plans.title')
          }
          items={[
            {
              icon: Pencil,
              iconColor: theme.colors.text.primary,
              title: t('workouts.plans.editTitle'),
              description: t('workouts.plans.editDescription'),
              onPress: () => {
                setEditingPlanId(selectedPlanId);
                setIsPlanMenuVisible(false);
                setIsPlanEditorVisible(true);
              },
            },
            {
              icon: Share2,
              iconColor: theme.colors.text.primary,
              title: t('workouts.plans.shareTitle'),
              description: t('workouts.plans.shareDescription'),
              onPress: () => {
                setShareTarget({
                  kind: 'plan',
                  id: selectedPlanId,
                  name: plans.find((plan) => plan.id === selectedPlanId)?.name ?? '',
                });
              },
            },
            {
              icon: Trash2,
              iconColor: theme.colors.status.error,
              title: t('workouts.plans.deleteTitle'),
              description: t('workouts.plans.deleteDescription'),
              titleColor: theme.colors.status.error,
              onPress: () => {
                setIsPlanMenuVisible(false);
                setIsDeletePlanConfirmationVisible(true);
              },
            },
          ]}
        />

        <BottomPopUpMenu
          visible={isScreenMenuVisible}
          onClose={() => setIsScreenMenuVisible(false)}
          title={t('workouts.title')}
          items={[
            {
              icon: Layers3,
              iconColor: theme.colors.accent.primary,
              title: t('workouts.plans.createTitle'),
              description: t('workouts.plans.createDescription'),
              onPress: () => {
                setEditingPlanId(undefined);
                setIsPlanEditorVisible(true);
              },
            },
            {
              icon: Plus,
              iconColor: theme.colors.accent.primary,
              title: t('workouts.createTemplate.title'),
              description: t('workouts.createTemplate.description'),
              onPress: () => {
                setIsCreateOptionsVisible(true);
              },
            },
            {
              icon: Footprints,
              iconColor: theme.colors.accent.primary,
              title: t('cardio.menuItem'),
              description: t('cardio.subtitle'),
              onPress: () => {
                setIsLogCardioVisible(true);
              },
            },
            {
              icon: History,
              iconColor: theme.colors.accent.primary,
              title: t('workouts.history.title'),
              description: t('workouts.history.description'),
              onPress: () => {
                setIsWorkoutHistoryVisible(true);
              },
            },
            {
              icon: Target,
              iconColor: theme.colors.accent.primary,
              title: t('exerciseGoals.title'),
              description: t('goalsManagement.exerciseGoalsSubtitle'),
              onPress: () => {
                setIsGoalsManagementModalVisible(true);
              },
            },
          ]}
        />

        {/*
        The plan picker, the plan editor and the delete-plan confirmation are screen-level siblings
        of the menus that open them, not `children` of those menus: every menu item closes its menu
        before running its handler, and a hidden `Modal` renders no children — so a follow-up modal
        parked inside one is unmounted the moment it is meant to appear. Sibling placement is safe
        here for the reason docs/FIXES.md allows it: only one of these is ever
        visible at a time, so no dismissed modal is left holding the iOS presenter.
      */}
        {planAssignment.modals}
        {shareTarget ? (
          <WorkoutShareSheet target={shareTarget} onClose={() => setShareTarget(null)} />
        ) : null}
        {isPlanEditorVisible ? (
          <CreateEditPlanModal
            visible={true}
            planId={editingPlanId}
            onClose={() => {
              setIsPlanEditorVisible(false);
              setEditingPlanId(undefined);
            }}
          />
        ) : null}
        <ConfirmationModal
          visible={isDeletePlanConfirmationVisible}
          onClose={() => setIsDeletePlanConfirmationVisible(false)}
          onConfirm={async () => {
            if (!selectedPlanId) {
              return;
            }

            setIsDeletingPlan(true);
            try {
              await WorkoutPlanService.deletePlan(selectedPlanId);
              confirmHaptic();
            } catch (error) {
              handleError(error, 'workouts.deletePlan', {
                snackbarMessage: t('workouts.plans.deleteError'),
              });
            } finally {
              setIsDeletingPlan(false);
              setIsDeletePlanConfirmationVisible(false);
            }
          }}
          title={t('workouts.plans.deleteConfirmation.title')}
          message={t('workouts.plans.deleteConfirmation.message', {
            name: plans.find((plan) => plan.id === selectedPlanId)?.name,
          })}
          confirmLabel={t('common.delete')}
          variant="destructive"
          isLoading={isDeletingPlan}
        />

        {isLogCardioVisible ? (
          <LogCardioModal
            visible={isLogCardioVisible}
            onClose={() => setIsLogCardioVisible(false)}
          />
        ) : null}

        {isWorkoutHistoryVisible ? (
          <PastWorkoutsHistoryModal
            visible={true}
            onClose={() => setIsWorkoutHistoryVisible(false)}
          />
        ) : null}

        <GoalsManagementModal
          visible={isGoalsManagementModalVisible}
          onClose={() => setIsGoalsManagementModalVisible(false)}
          tab="fitness"
        />

        <WorkoutSessionHistoryModal
          visible={isPreviewModalVisible && !!previewTemplate ? !isLoadingPreview : false}
          onClose={() => {
            setPreviewTarget(null);
          }}
          isPreview={true}
          workoutTemplate={previewTemplate || undefined}
          templateSets={previewTemplateSets}
          templateExercises={previewTemplateExercises}
          exercises={previewExercises}
          onStartWorkout={handleStartWorkoutFromPreview}
        />

        <WorkoutReminderExplainerSheet
          reminder={explainedReminder}
          onClose={closeReminderExplainer}
        />
      </AreaLockGate>
    </MasterLayout>
  );
}
