import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import type { EmptyProgressSection } from '@/utils/progressEmptyPeriod';

type ProgressEmptyPeriodNoticeProps = {
  sections: readonly EmptyProgressSection[];
  onShowAll: () => void;
};

const SECTION_KEYS = {
  bodyMetrics: 'progress.emptyPeriod.bodyMetrics',
  nutrition: 'progress.emptyPeriod.nutrition',
  workouts: 'progress.emptyPeriod.workouts',
} as const satisfies Record<EmptyProgressSection, string>;

export function ProgressEmptyPeriodNotice({ sections, onShowAll }: ProgressEmptyPeriodNoticeProps) {
  const { t } = useTranslation();

  if (sections.length === 0) {
    return null;
  }

  return (
    <View className="px-4 pb-4">
      <GenericCard variant="flat">
        <View className="gap-3" style={{ padding: 16 }}>
          <View className="gap-1">
            {sections.map((section) => (
              <Text key={section} className="text-sm text-text-secondary">
                {t(SECTION_KEYS[section])}
              </Text>
            ))}
          </View>
          <View className="flex-row flex-wrap">
            <Button
              label={t('common.showAllTime')}
              variant="secondary"
              size="sm"
              width="auto"
              onPress={onShowAll}
            />
          </View>
        </View>
      </GenericCard>
    </View>
  );
}
