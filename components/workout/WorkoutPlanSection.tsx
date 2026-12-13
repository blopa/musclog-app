import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { WorkoutCard } from '@/components/cards/WorkoutCard';
import { SkinBox } from '@/components/skin/SkinBox';
import { Accordion } from '@/components/theme/Accordion';
import { MenuButton } from '@/components/theme/MenuButton';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import type { PlanSection } from '@/utils/workoutPlanGrouping';

interface WorkoutPlanSectionProps {
  section: PlanSection;
  isOpen: boolean;
  onToggle: () => void;
  onPlanMenu: () => void;
  onStartWorkout: (templateId: string, planId: string) => Promise<void>;
  onPreviewWorkout: (templateId: string, planId: string) => void;
  onWorkoutMenu: (templateId: string, workoutName: string, planId: string) => void;
}

export function WorkoutPlanSection({
  section,
  isOpen,
  onToggle,
  onPlanMenu,
  onStartWorkout,
  onPreviewWorkout,
  onWorkoutMenu,
}: WorkoutPlanSectionProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);
  const { locale } = useFormatAppNumber();
  const weekdayNames = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) =>
        new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(new Date(2024, 0, 1 + index))
      ),
    [locale]
  );
  const maxHeight = Math.max(480, section.workouts.length * 260 + 80);

  return (
    <Accordion
      title={section.plan.name}
      isOpen={isOpen}
      onToggle={onToggle}
      maxHeight={maxHeight}
      headerContent={
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="min-w-0 flex-1">
            <Text
              className="text-base font-semibold text-text-primary"
              style={displayFont}
              numberOfLines={1}
            >
              {section.plan.name}
            </Text>
            <Text className="mt-1 text-xs text-text-secondary" numberOfLines={1}>
              {[
                t('workouts.plans.workoutCount', { count: section.workouts.length }),
                t(`workouts.plans.cycleType.${section.plan.cycleType}`),
                ...(section.plan.difficulty
                  ? [t(`workouts.browseTemplatesModal.tabs.${section.plan.difficulty}`)]
                  : []),
              ].reduce((first, second) => t('common.joinDot', { first, second }))}
            </Text>
          </View>
          <MenuButton
            accessibilityLabel={t('common.a11y.moreOptions')}
            onPress={onPlanMenu}
            size="sm"
          />
        </View>
      }
    >
      <View className="gap-4 p-4">
        {section.workouts.map(({ template, membership }) => {
          const schedule =
            section.plan.cycleType === 'weekly'
              ? membership.weekDays?.map((day) => weekdayNames[day]).join(', ')
              : undefined;
          const scheduleLabel = schedule || t('workouts.plans.unscheduled');
          let scheduleNode = null;
          if (section.plan.cycleType === 'weekly') {
            scheduleNode = plated ? (
              <SkinBox
                tone={schedule ? 'primary' : 'highlight'}
                className="self-start rounded-tag px-2 py-1"
              >
                <Text className="text-xs font-medium text-text-primary">{scheduleLabel}</Text>
              </SkinBox>
            ) : (
              <Text
                className={`text-xs font-medium ${schedule ? 'text-text-secondary' : 'text-status-warning'}`}
              >
                {scheduleLabel}
              </Text>
            );
          }

          return (
            <View key={`${section.plan.id}:${template.id}`} className="gap-2">
              {scheduleNode}
              <WorkoutCard
                name={template.name}
                lastCompleted={template.lastCompleted}
                lastCompletedTimestamp={template.lastCompletedTimestamp}
                exerciseCount={template.exerciseCount}
                duration={template.duration}
                icon={template.icon}
                variant="standard"
                onStart={() => onStartWorkout(template.id, section.plan.id)}
                onPress={() => onPreviewWorkout(template.id, section.plan.id)}
                onMore={() => onWorkoutMenu(template.id, template.name, section.plan.id)}
              />
            </View>
          );
        })}
      </View>
    </Accordion>
  );
}
