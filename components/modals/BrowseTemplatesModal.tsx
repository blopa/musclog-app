import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import type { TFunction } from 'i18next';
import { Search } from 'lucide-react-native';
import type { ComponentProps, ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { GenericCard } from '@/components/cards/GenericCard';
import { FilterTabs } from '@/components/FilterTabs';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { PlatedStatStrip } from '@/components/skin/PlatedStatStrip';
import { Sticker } from '@/components/skin/Sticker';
import { TextInput } from '@/components/theme/TextInput';
import {
  getWorkoutTemplates,
  type RawWorkoutTemplate,
  type WorkoutTemplateDifficulty,
} from '@/data/workoutTemplates';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';
import { isPlated, type ToneName } from '@/utils/skin';

import { FullScreenModal } from './FullScreenModal';

type WorkoutTemplate = {
  id: string;
  title: string;
  difficulty: WorkoutTemplateDifficulty;
  duration: string;
  exercises: string;
  sets: string;
  icon: MaterialIconName;
};

type MaterialIconName = ComponentProps<typeof MaterialIcons>['name'];

export function getRawTemplateById(templateId: string, locale?: string): RawWorkoutTemplate | null {
  const match = templateId.match(/^template-(\d+)-/);
  if (!match) {
    return null;
  }

  const index = parseInt(match[1], 10);
  const workoutTemplates = getWorkoutTemplates(locale);
  if (index < 0 || index >= workoutTemplates.length) {
    return null;
  }

  return workoutTemplates[index];
}

const getNormalizedTemplates = (t: TFunction, locale: string) => {
  const workoutTemplates = getWorkoutTemplates(locale);
  const normalizedTemplates: WorkoutTemplate[] = workoutTemplates.map((item, idx) => {
    const title =
      item.title || t('workouts.browseTemplatesModal.templateName', { number: idx + 1 });
    const difficulty = item.difficulty ?? 'beginner';

    let duration = '';
    if (typeof item.duration === 'number') {
      duration = `${item.duration} ${t('common.min')}`;
    } else if (typeof item.duration === 'string') {
      duration = item.duration;
    }

    let exercisesText = '';
    let totalSets = 0;
    if (Array.isArray(item.exercises)) {
      const count = item.exercises.length;
      exercisesText = t('workouts.browseTemplatesModal.stats.exercisesQty', { count });
      totalSets = item.exercises.reduce((sum, e) => sum + (e.sets || 0), 0);
    } else if (typeof item.exercises === 'number') {
      exercisesText = t('workouts.browseTemplatesModal.stats.exercisesQty', {
        count: item.exercises,
      });
    } else if (typeof item.exercises === 'string') {
      exercisesText = item.exercises;
    }

    if (!totalSets && typeof item.sets === 'number') {
      totalSets = item.sets;
    }

    const setsText = totalSets
      ? t('workouts.browseTemplatesModal.stats.setsQty', { count: totalSets })
      : '';

    const iconKey = (item.icon || 'fitness-center') as MaterialIconName;

    const id = `template-${idx}-${title.replace(/\s+/g, '-').toLowerCase()}`;

    return {
      id,
      title,
      difficulty,
      duration,
      exercises: exercisesText,
      sets: setsText,
      icon: iconKey,
    } as WorkoutTemplate;
  });

  return normalizedTemplates;
};

const STICKER_SIZE = 36;

const DIFFICULTY_TONES: Record<WorkoutTemplateDifficulty, ToneName> = {
  beginner: 'primary',
  intermediate: 'orange',
  advanced: 'pink',
};

type BrowseTemplatesModalProps = {
  visible: boolean;
  onClose: () => void;
  onTemplateSelect?: (template: WorkoutTemplate) => void;
  children?: ReactNode;
};

export function BrowseTemplatesModal({
  visible,
  onClose,
  onTemplateSelect,
  children,
}: BrowseTemplatesModalProps) {
  const { i18n, t } = useTranslation();
  const theme = useTheme();
  const isCramped = useIsCramped();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const getDifficultyColor = (difficulty: WorkoutTemplateDifficulty) => {
    switch (difficulty) {
      case 'beginner':
        return {
          bg: theme.colors.accent.primary10,
          text: theme.colors.accent.primary,
          border: theme.colors.accent.primary20,
        };
      case 'intermediate':
        return {
          bg: theme.colors.status.amber10,
          text: theme.colors.status.amber,
          border: addOpacityToHex(theme.colors.status.amber, 0.2),
        };
      case 'advanced':
        return {
          bg: theme.colors.status.error10,
          text: theme.colors.status.error,
          border: theme.colors.status.error20,
        };
      default:
        return {
          bg: theme.colors.background.tint,
          text: theme.colors.text.secondary,
          border: theme.colors.border.default,
        };
    }
  };

  const normalizedTemplates = getNormalizedTemplates(t, i18n.resolvedLanguage ?? i18n.language);

  const filteredTemplates = normalizedTemplates.filter((template) => {
    const matchesSearch = template.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      selectedCategory === 'all' ||
      template.difficulty === selectedCategory ||
      template.title.toLowerCase().includes(selectedCategory.toLowerCase());
    return matchesSearch && matchesCategory;
  });

  const renderTemplateCard = (template: WorkoutTemplate) => {
    const difficultyColors = getDifficultyColor(template.difficulty);
    const difficultyLabel = t(`workouts.browseTemplatesModal.tabs.${template.difficulty}`);

    if (isPlated(theme.skin)) {
      const tone = DIFFICULTY_TONES[template.difficulty];

      return (
        <PlatedBandCard
          key={template.id}
          tone={tone}
          plateTone={tone}
          title={template.title}
          subtitle={difficultyLabel}
          onPress={() => onTemplateSelect?.(template)}
          leading={
            isCramped ? null : (
              <Sticker size={STICKER_SIZE} tone="paper" tilt={-4}>
                {(ink) => <MaterialIcons name={template.icon} size={20} color={ink} />}
              </Sticker>
            )
          }
        >
          <PlatedStatStrip
            stats={[
              {
                label: t('workouts.browseTemplatesModal.stats.duration'),
                value: template.duration,
              },
              {
                label: t('workouts.browseTemplatesModal.stats.exercises'),
                value: template.exercises,
              },
              { label: t('workouts.browseTemplatesModal.stats.sets'), value: template.sets },
            ]}
          />
        </PlatedBandCard>
      );
    }

    return (
      <GenericCard
        key={template.id}
        variant="flat"
        isPressable
        onPress={() => onTemplateSelect?.(template)}
        containerStyle={{ marginBottom: theme.spacing.padding.md }}
      >
        <View className="p-4">
          <View className="mb-4 flex-row items-start justify-between">
            <View
              className="h-12 w-12 items-center justify-center overflow-hidden rounded-full"
              style={{ backgroundColor: theme.colors.accent.primary10 }}
            >
              <MaterialIcons name={template.icon} size={24} color={theme.colors.accent.primary} />
            </View>
            <View
              className="rounded-tag border px-3 py-1"
              style={{
                backgroundColor: difficultyColors.bg,
                borderColor: difficultyColors.border,
              }}
            >
              <Text className="text-xs font-semibold" style={{ color: difficultyColors.text }}>
                {difficultyLabel}
              </Text>
            </View>
          </View>

          <Text className="mb-4 text-lg font-semibold text-text-primary">{template.title}</Text>

          <View className="flex-row flex-wrap items-center gap-x-6 gap-y-3 border-t border-ink/5 pt-3">
            <View className="flex-col gap-0.5">
              <Text className="text-xs font-semibold text-text-secondary">
                {t('workouts.browseTemplatesModal.stats.duration')}
              </Text>
              <View className="flex-row items-center gap-1.5">
                <MaterialIcons name="schedule" size={16} color={theme.colors.accent.primary} />
                <Text className="text-sm font-medium text-text-secondary">{template.duration}</Text>
              </View>
            </View>
            <View className="flex-col gap-0.5">
              <Text className="text-xs font-semibold text-text-secondary">
                {t('workouts.browseTemplatesModal.stats.exercises')}
              </Text>
              <View className="flex-row items-center gap-1.5">
                <MaterialIcons
                  name="format-list-bulleted"
                  size={16}
                  color={theme.colors.accent.primary}
                />
                <Text className="text-sm font-medium text-text-secondary">
                  {template.exercises}
                </Text>
              </View>
            </View>
            <View className="flex-col gap-0.5">
              <Text className="text-xs font-semibold text-text-secondary">
                {t('workouts.browseTemplatesModal.stats.sets')}
              </Text>
              <View className="flex-row items-center gap-1.5">
                <MaterialIcons
                  name="fitness-center"
                  size={16}
                  color={theme.colors.accent.primary}
                />
                <Text className="text-sm font-medium text-text-secondary">{template.sets}</Text>
              </View>
            </View>
          </View>
        </View>
      </GenericCard>
    );
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('workouts.browseTemplatesModal.title')}
      scrollable={false}
    >
      <KeyboardAwareScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        bottomOffset={16}
      >
        <View className="bg-bg-primary px-4 pb-4 pt-6">
          <View className="mb-5">
            <TextInput
              label=""
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t('workouts.browseTemplatesModal.searchPlaceholder') as string}
              icon={<Search size={theme.iconSize.lg} color={theme.colors.text.tertiary} />}
            />
          </View>

          <FilterTabs
            tabs={[
              { id: 'all', label: t('workouts.browseTemplatesModal.tabs.all') },
              { id: 'beginner', label: t('workouts.browseTemplatesModal.tabs.beginner') },
              { id: 'intermediate', label: t('workouts.browseTemplatesModal.tabs.intermediate') },
              { id: 'advanced', label: t('workouts.browseTemplatesModal.tabs.advanced') },
              { id: 'strength', label: t('workouts.browseTemplatesModal.tabs.strength') },
              { id: 'hypertrophy', label: t('workouts.browseTemplatesModal.tabs.hypertrophy') },
              { id: 'cardio', label: t('workouts.browseTemplatesModal.tabs.cardio') },
            ]}
            activeTab={selectedCategory}
            onTabChange={setSelectedCategory}
            showContainer={false}
            containerClassName=""
            scrollViewContentContainerStyle={{ paddingHorizontal: 0 }}
          />
        </View>

        <View className="gap-2 px-4 py-4 pb-28">{filteredTemplates.map(renderTemplateCard)}</View>
      </KeyboardAwareScrollView>

      {children}
    </FullScreenModal>
  );
}
