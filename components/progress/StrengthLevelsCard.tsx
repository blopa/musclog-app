import { GenericCard } from 'platework/src/components/GenericCard';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  StrengthHowItWorks,
  StrengthLevelSummary,
} from '@/components/strength/StrengthLevelSummary';
import { useAppLock } from '@/context/AppLockContext';
import type { ExerciseStrengthGrade } from '@/database/repositories/StrengthLevelRepository';
import { useStrengthLevels } from '@/hooks/useStrengthLevels';
import { useTheme } from '@/hooks/useTheme';
import { STRENGTH_GRADED_EXERCISE_IDS } from '@/utils/strengthGradedLifts';
import { STRENGTH_LEVELS } from '@/utils/strengthLevel';

const GRADED_IDS = [...STRENGTH_GRADED_EXERCISE_IDS];

function strongestFirst(a: ExerciseStrengthGrade, b: ExerciseStrengthGrade): number {
  const byLevel = STRENGTH_LEVELS.indexOf(b.grade.level) - STRENGTH_LEVELS.indexOf(a.grade.level);
  return byLevel !== 0 ? byLevel : b.grade.normalizedStrength - a.grade.normalizedStrength;
}

export function StrengthLevelsCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { isLocked } = useAppLock();
  const locked = isLocked('workout');
  const { grades, performedWithoutWeighIn } = useStrengthLevels(GRADED_IDS, { enabled: !locked });

  if (locked) {
    return null;
  }

  const rows = [...grades.values()].sort(strongestFirst);
  if (rows.length === 0 && !performedWithoutWeighIn) {
    return null;
  }

  const plated = isPlated(theme.skin);
  const platedDividerStyle = isPlated(theme.skin)
    ? {
        borderTopWidth: theme.skin.outline.regular,
        borderTopColor: theme.skin.tones.dark.outline,
      }
    : undefined;

  const rowDividerClass = plated ? 'pt-4' : 'border-t border-border-light pt-4';

  const content = (
    <View className="gap-4 p-4">
      {!plated ? (
        <Text className="text-lg font-semibold text-text-primary">{t('strengthLevels.title')}</Text>
      ) : null}
      {rows.length === 0 ? (
        <Text className="text-base text-text-secondary">{t('strengthLevels.addWeighIn')}</Text>
      ) : (
        rows.map((row, index) => (
          <View
            key={row.exerciseId}
            className={index > 0 ? rowDividerClass : undefined}
            style={index > 0 ? platedDividerStyle : undefined}
          >
            <StrengthLevelSummary
              exerciseId={row.exerciseId}
              exerciseName={row.exerciseName}
              grade={row.grade}
              estimated1RmKg={row.estimated1RmKg}
            />
          </View>
        ))
      )}
      {rows.length > 0 ? (
        <View
          className={plated ? 'pt-3' : 'border-t border-border-light pt-3'}
          style={platedDividerStyle}
        >
          <StrengthHowItWorks />
        </View>
      ) : null}
    </View>
  );

  if (plated) {
    return (
      <PlatedBandCard tone="cyan" title={t('strengthLevels.title')}>
        {content}
      </PlatedBandCard>
    );
  }

  return <GenericCard variant="flat">{content}</GenericCard>;
}
