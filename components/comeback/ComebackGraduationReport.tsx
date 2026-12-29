import { Button } from 'platework/src/components/Button';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useNativeShareText } from '@/hooks/useNativeShareText';
import type { GraduationReport } from '@/utils/comeback/graduationReport';
import { handleError } from '@/utils/handleError';

export function ComebackGraduationReport({ report }: { report: GraduationReport }) {
  const { t } = useTranslation();
  const { shareText } = useNativeShareText();
  const [preview, setPreview] = useState(false);
  const [sharing, setSharing] = useState(false);
  const lines = [
    ...(report.includesWorkouts
      ? [
          t('comeback.graduation.workouts', { count: report.workouts }),
          t('comeback.graduation.short', { count: report.shortWorkouts }),
          t('comeback.graduation.minutes', { count: report.trainingMinutes }),
        ]
      : []),
    ...(report.includesNutrition
      ? [t('comeback.graduation.food', { count: report.foodDays })]
      : []),
    t('comeback.graduation.weeks', { count: report.attendanceWeeks }),
  ];
  // Sharing is an explicit action and contains only training attendance by default.
  const shareLines = [
    t('comeback.graduation.title'),
    ...(report.includesWorkouts
      ? [
          t('comeback.graduation.workouts', { count: report.workouts }),
          t('comeback.graduation.short', { count: report.shortWorkouts }),
        ]
      : []),
    t('comeback.graduation.weeks', { count: report.attendanceWeeks }),
  ];
  const share = async () => {
    setSharing(true);
    try {
      await shareText(shareLines.join('\n'));
    } catch (error) {
      handleError(error, 'comebackGraduation.share');
    } finally {
      setSharing(false);
    }
  };

  return (
    <SkinBox
      className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
      testID="comeback-graduation-report"
    >
      <Text className="text-xl font-bold text-text-primary">{t('comeback.graduation.title')}</Text>
      {lines.map((line, index) => (
        <Text key={index} className="text-base text-text-primary">
          {line}
        </Text>
      ))}
      <Text className="text-sm text-text-secondary">{t('comeback.graduation.body')}</Text>
      {preview ? (
        <View className="gap-2">
          <Text className="text-sm text-text-secondary">{shareLines.join('\n')}</Text>
          <Button
            label={t('comeback.graduation.share')}
            variant="accent"
            size="md"
            width="full"
            loading={sharing}
            onPress={() => void share()}
          />
          <Button
            label={t('comeback.support.skip')}
            variant="outline"
            size="md"
            width="full"
            onPress={() => setPreview(false)}
          />
        </View>
      ) : (
        <Button
          label={t('comeback.graduation.preview')}
          variant="outline"
          size="md"
          width="full"
          onPress={() => setPreview(true)}
        />
      )}
    </SkinBox>
  );
}
