import { Dumbbell, Search, WifiOff } from 'lucide-react-native';
import { Accordion } from 'platework/src/components/Accordion';
import { AnimatedContent } from 'platework/src/components/AnimatedContent';
import { ErrorStateCard } from 'platework/src/components/ErrorStateCard';
import { GenericCard } from 'platework/src/components/GenericCard';
import { ListAddButton } from 'platework/src/components/ListAddButton';
import { MenuButton } from 'platework/src/components/MenuButton';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { WorkoutCard } from '@/components/cards/WorkoutCard';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { useTheme } from '@/hooks/useTheme';
import type { WorkoutTemplateWithMetadata } from '@/hooks/useWorkoutTemplates';
import {
  filterWorkoutPlans,
  groupTemplatesByPlan,
  type PlanMembershipSummary,
  type WorkoutPlanSummary,
} from '@/utils/workoutPlanGrouping';

import { WorkoutLibrarySkeleton } from './WorkoutLibrarySkeleton';
import { WorkoutPlanSection } from './WorkoutPlanSection';

interface WorkoutLibraryContentProps {
  activeFilter: string;
  error: string | null;
  isLoading: boolean;
  memberships: PlanMembershipSummary[];
  openAccordions: Record<string, boolean>;
  plans: WorkoutPlanSummary[];
  searchQuery: string;
  templates: WorkoutTemplateWithMetadata[];
  onArchiveWorkout: (templateId: string) => Promise<void>;
  onUnarchiveWorkout: (templateId: string) => Promise<void>;
  onClearSearch: () => void;
  onCreateWorkout: () => void;
  onOpenPlanMenu: (planId: string) => void;
  onOpenWorkoutMenu: (templateId: string, workoutName: string, planId?: string) => void;
  onStartWorkout: (templateId: string, planId?: string) => Promise<void>;
  onPreviewWorkout: (templateId: string, planId?: string) => void;
  onToggleAccordion: (id: string) => void;
}

export function WorkoutLibraryContent({
  activeFilter,
  error,
  isLoading,
  memberships,
  openAccordions,
  plans,
  searchQuery,
  templates,
  onArchiveWorkout,
  onUnarchiveWorkout,
  onClearSearch,
  onCreateWorkout,
  onOpenPlanMenu,
  onOpenWorkoutMenu,
  onStartWorkout,
  onPreviewWorkout,
  onToggleAccordion,
}: WorkoutLibraryContentProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const hasSearchQuery = Boolean(searchQuery.trim());
  const isArchived = activeFilter === 'archived';
  const visiblePlans = useMemo(
    () =>
      filterWorkoutPlans(plans, isArchived ? 'archived' : 'active', isArchived ? searchQuery : ''),
    [isArchived, plans, searchQuery]
  );
  const showPlanSections = !isArchived && visiblePlans.length > 0;

  const { sections, unplanned } = useMemo(
    () =>
      groupTemplatesByPlan(
        showPlanSections ? visiblePlans : [],
        memberships,
        templates.filter(
          (template) => activeFilter === 'all' || isArchived || template.type === activeFilter
        ),
        searchQuery
      ),
    [activeFilter, isArchived, memberships, searchQuery, showPlanSections, templates, visiblePlans]
  );

  const searchResults = useMemo(
    () => [
      ...sections.flatMap((section) =>
        section.workouts.map(({ template }) => ({ plan: section.plan, template }))
      ),
      ...unplanned.map((template) => ({ plan: undefined, template })),
    ],
    [sections, unplanned]
  );
  const archivedPlans = isArchived ? visiblePlans : [];
  const resultCount = searchResults.length + archivedPlans.length;
  const createWorkoutButton =
    templates.length > 0 ? (
      <ListAddButton label={t('workouts.createTemplate.title')} onPress={onCreateWorkout} />
    ) : null;

  if (error) {
    return (
      <ErrorStateCard
        icon={WifiOff}
        title={t('errors.connectionTimeout.title')}
        description={t('errors.connectionTimeout.description')}
        buttonLabel={t('errors.connectionTimeout.tryAgain')}
        onButtonPress={() => {}}
      />
    );
  }

  if (isLoading) {
    return <WorkoutLibrarySkeleton />;
  }

  if (resultCount === 0) {
    return (
      <>
        {hasSearchQuery ? (
          <EmptyStateCard
            icon={Search}
            title={t('workouts.noSearchResults')}
            description={t('workouts.noSearchResultsDescription', { query: searchQuery })}
            buttonLabel={t('workouts.noSearchResultsButtonLabel')}
            onButtonPress={onClearSearch}
          />
        ) : (
          <EmptyStateCard
            icon={Dumbbell}
            pose="lifting"
            bare
            title={t('emptyStates.workouts.title')}
            description={t('emptyStates.workouts.description')}
            buttonLabel={t('emptyStates.workouts.buttonLabel')}
            buttonVariant="gradientCta"
            onButtonPress={onCreateWorkout}
          />
        )}
        {createWorkoutButton}
      </>
    );
  }

  if (!showPlanSections || hasSearchQuery) {
    return (
      <>
        <AnimatedContent style={{ gap: theme.spacing.gap.base }}>
          {archivedPlans.map((plan) => (
            <GenericCard key={plan.id} variant="flat">
              <View className="flex-row items-center gap-3 p-4" testID={`archived-plan-${plan.id}`}>
                <View className="min-w-0 flex-1">
                  <Text
                    className="text-base font-semibold text-text-primary"
                    style={displayFont}
                    numberOfLines={1}
                  >
                    {plan.name}
                  </Text>
                  <Text className="mt-1 text-xs text-text-secondary" numberOfLines={1}>
                    {t('common.joinDot', {
                      first: t('workouts.plans.title'),
                      second: t(`workouts.plans.cycleType.${plan.cycleType}`),
                    })}
                  </Text>
                </View>
                <MenuButton
                  accessibilityLabel={t('common.a11y.moreOptions')}
                  onPress={() => onOpenPlanMenu(plan.id)}
                  size="sm"
                />
              </View>
            </GenericCard>
          ))}
          {searchResults.map(({ template, plan }) => {
            return (
              <View key={`${plan?.id ?? 'unplanned'}:${template.id}`} className="gap-2">
                {hasSearchQuery && showPlanSections ? (
                  <Text className="self-start rounded-tag bg-tint-primary px-2 py-1 text-xs font-medium text-text-accent">
                    {plan?.name ?? t('workouts.plans.unplanned')}
                  </Text>
                ) : null}
                <WorkoutCard
                  name={template.name}
                  lastCompleted={template.lastCompleted}
                  lastCompletedTimestamp={template.lastCompletedTimestamp}
                  exerciseCount={template.exerciseCount}
                  duration={template.duration}
                  icon={template.icon}
                  variant="standard"
                  onStart={() => onStartWorkout(template.id, plan?.id)}
                  onPress={() => onPreviewWorkout(template.id, plan?.id)}
                  onArchive={
                    activeFilter === 'archived' ? undefined : () => onArchiveWorkout(template.id)
                  }
                  onUnarchive={
                    activeFilter === 'archived' ? () => onUnarchiveWorkout(template.id) : undefined
                  }
                  onMore={() => onOpenWorkoutMenu(template.id, template.name, plan?.id)}
                />
              </View>
            );
          })}
        </AnimatedContent>
        {createWorkoutButton}
      </>
    );
  }

  return (
    <>
      <AnimatedContent style={{ gap: theme.spacing.gap.base }}>
        {sections.map((section) => (
          <WorkoutPlanSection
            key={section.plan.id}
            section={section}
            isOpen={openAccordions[section.plan.id] ?? true}
            onToggle={() => onToggleAccordion(section.plan.id)}
            onPlanMenu={() => onOpenPlanMenu(section.plan.id)}
            onStartWorkout={(templateId, planId) => onStartWorkout(templateId, planId)}
            onPreviewWorkout={onPreviewWorkout}
            onWorkoutMenu={onOpenWorkoutMenu}
          />
        ))}
        {unplanned.length > 0 ? (
          <Accordion
            title={t('workouts.plans.unplanned')}
            count={unplanned.length}
            isOpen={openAccordions.unplanned ?? true}
            onToggle={() => onToggleAccordion('unplanned')}
            maxHeight={Math.max(480, unplanned.length * 240 + 80)}
          >
            <View className="gap-4 p-4">
              {unplanned.map((template) => (
                <WorkoutCard
                  key={template.id}
                  name={template.name}
                  lastCompleted={template.lastCompleted}
                  lastCompletedTimestamp={template.lastCompletedTimestamp}
                  exerciseCount={template.exerciseCount}
                  duration={template.duration}
                  icon={template.icon}
                  variant="standard"
                  onStart={() => onStartWorkout(template.id)}
                  onPress={() => onPreviewWorkout(template.id)}
                  onMore={() => onOpenWorkoutMenu(template.id, template.name)}
                />
              ))}
            </View>
          </Accordion>
        ) : null}
      </AnimatedContent>

      {createWorkoutButton}
    </>
  );
}
