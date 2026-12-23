import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';

import { StatStrip, type StatStripItem } from '@/components/StatStrip';
import { SkinTag } from '@/components/theme/SkinTag';
import { TextButton } from '@/components/theme/TextButton';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import { STRENGTH_LEVELS, type StrengthGrade, type StrengthLevel } from '@/utils/strengthLevel';
import {
  nextLevelDisplay,
  strengthLevelIndex,
  strengthLevelWording,
} from '@/utils/strengthLevelDisplay';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

export const OPENPOWERLIFTING_URL = 'https://www.openpowerlifting.org';

const LEVEL_LABEL_KEYS: Record<
  StrengthLevel,
  | 'strengthLevels.levels.beginner'
  | 'strengthLevels.levels.novice'
  | 'strengthLevels.levels.intermediate'
  | 'strengthLevels.levels.advanced'
  | 'strengthLevels.levels.elite'
> = {
  beginner: 'strengthLevels.levels.beginner',
  novice: 'strengthLevels.levels.novice',
  intermediate: 'strengthLevels.levels.intermediate',
  advanced: 'strengthLevels.levels.advanced',
  elite: 'strengthLevels.levels.elite',
};

type StrengthLevelSummaryProps = {
  exerciseId: string;
  exerciseName?: string;
  grade: StrengthGrade;
  estimated1RmKg: number;
};

export function StrengthLevelSummary({
  exerciseId,
  exerciseName,
  grade,
  estimated1RmKg,
}: StrengthLevelSummaryProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { unitsFor } = useExerciseUserSettings();
  const { formatDecimal } = useFormatAppNumber();

  const platedSkin = isPlated(theme.skin) ? theme.skin : undefined;
  const units = unitsFor(exerciseId);
  const unit = t(getWeightUnitI18nKey(units));
  const wording = strengthLevelWording(grade);
  const lowest = wording.kind === 'single' ? wording.level : wording.lower;
  const filledSteps = strengthLevelIndex(lowest) + 1;

  const label =
    wording.kind === 'single'
      ? t(LEVEL_LABEL_KEYS[wording.level])
      : t('strengthLevels.rangeLabel', {
          lower: t(LEVEL_LABEL_KEYS[wording.lower]),
          upper: t(LEVEL_LABEL_KEYS[wording.upper]),
        });

  const stats: StatStripItem[] = [
    {
      key: 'current',
      value: formatDecimal(kgToDisplay(estimated1RmKg, units), 1),
      unit,
      label: t('strengthLevels.estimated1rm'),
      valueColor: theme.colors.text.primary,
    },
    ...(grade.nextLevel !== null && grade.nextLevelKg !== null
      ? [
          {
            key: 'next',
            value: formatDecimal(nextLevelDisplay(grade.nextLevelKg, units), 1),
            unit,
            label: t('strengthLevels.toReach', { level: t(LEVEL_LABEL_KEYS[grade.nextLevel]) }),
            valueColor: theme.colors.accent.primary,
            plateTone: 'primary' as const,
          },
        ]
      : []),
  ];

  const borderColor = platedSkin ? platedSkin.tones.dark.outline : theme.colors.border.light;

  return (
    <View className="gap-3">
      {exerciseName ? (
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text className="min-w-0 shrink text-base font-semibold text-text-primary">
            {exerciseName}
          </Text>
          {platedSkin ? (
            <SkinTag tone="primary" label={label} />
          ) : (
            <View
              className="rounded-tag px-2.5 py-0.5"
              style={{ backgroundColor: theme.colors.accent.primary10 }}
            >
              <Text className="text-xs font-semibold text-accent-primary">{label}</Text>
            </View>
          )}
        </View>
      ) : (
        <Text
          className="text-xl font-bold text-text-primary"
          style={platedSkin ? displayFont : undefined}
        >
          {label}
        </Text>
      )}
      <View className="gap-1.5" accessible accessibilityLabel={label}>
        <View className="flex-row gap-1.5" accessible={false}>
          {STRENGTH_LEVELS.map((step, index) => {
            const filled = index < filledSteps;
            return (
              <View
                key={step}
                className={`${platedSkin ? 'h-3' : 'h-2'} flex-1 rounded-tag`}
                style={
                  platedSkin
                    ? {
                        backgroundColor: filled
                          ? theme.colors.accent.primary
                          : theme.colors.background.primary,
                        borderWidth: platedSkin.outline.regular,
                        borderColor: platedSkin.tones.dark.outline,
                      }
                    : {
                        backgroundColor: filled
                          ? theme.colors.accent.primary
                          : theme.colors.background.ink10,
                      }
                }
              />
            );
          })}
        </View>
        <View className="flex-row justify-between" accessible={false}>
          <Text className="text-xs font-medium text-text-secondary">
            {t(LEVEL_LABEL_KEYS.beginner)}
          </Text>
          <Text className="text-xs font-medium text-text-secondary">
            {t(LEVEL_LABEL_KEYS.elite)}
          </Text>
        </View>
      </View>
      {wording.kind === 'range' ? (
        <Text className="text-sm text-text-secondary">{t('strengthLevels.otherNote')}</Text>
      ) : null}
      <StatStrip
        size="lg"
        items={stats}
        platedSkin={platedSkin}
        palette={{
          background: theme.colors.background.primary,
          accentGround: theme.colors.background.card,
          border: borderColor,
          label: theme.colors.text.secondary,
          unit: theme.colors.text.secondary,
        }}
      />
    </View>
  );
}

export function StrengthHowItWorks() {
  const { t } = useTranslation();
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  const borderColor = isPlated(theme.skin)
    ? theme.skin.tones.dark.outline
    : theme.colors.border.light;

  return (
    <View>
      <TextButton
        label={t('strengthLevels.howItWorks')}
        tone="muted"
        icon={open ? ChevronUp : ChevronDown}
        iconPosition="right"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
      />
      {open ? (
        <View
          className="mt-1 gap-1.5 rounded-control p-3"
          style={{
            backgroundColor: theme.colors.background.primary,
            borderWidth: 1,
            borderColor,
          }}
        >
          <Text className="text-sm text-text-secondary">{t('strengthLevels.sourceNote')}</Text>
          <TextButton
            label={t('strengthLevels.sourceLink')}
            onPress={() => {
              Linking.openURL(OPENPOWERLIFTING_URL).catch(() => {});
            }}
          />
        </View>
      ) : null}
    </View>
  );
}
