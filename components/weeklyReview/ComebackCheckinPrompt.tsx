import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ListRow } from '@/components/theme/ListRow';
import { FEEL_LABEL_KEYS } from '@/utils/comeback/comebackCopy';
import type { ComebackFeel } from '@/utils/comeback/comebackState';

const FEELS: ComebackFeel[] = ['easy', 'right', 'hard'];

export function ComebackCheckinPrompt({
  week,
  busy,
  onAnswer,
}: {
  week: 2 | 4;
  busy: boolean;
  onAnswer: (week: 2 | 4, feel: ComebackFeel) => void;
}) {
  const { t } = useTranslation();

  return (
    <View className="gap-3" testID="review-training-comeback">
      <Text className="text-xs font-semibold text-text-secondary">
        {t('weeklyReview.comebackCheckin.title')}
      </Text>
      <Text className="text-sm text-text-secondary">
        {t('weeklyReview.comebackCheckin.question', { week })}
      </Text>
      <View className="gap-2">
        {FEELS.map((feel) => (
          <ListRow
            key={feel}
            title={t(FEEL_LABEL_KEYS[feel])}
            disabled={busy}
            onPress={() => onAnswer(week, feel)}
          />
        ))}
      </View>
    </View>
  );
}
