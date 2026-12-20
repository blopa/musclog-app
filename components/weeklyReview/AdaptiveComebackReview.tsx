import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ListRow } from '@/components/theme/ListRow';
import { comebackWeekBounds } from '@/utils/comeback/adaptiveComeback';
import { FEEL_LABEL_KEYS } from '@/utils/comeback/comebackCopy';
import { outcomeMeetsTarget } from '@/utils/comeback/comebackProgram';
import {
  COMEBACK_FEELS,
  type ComebackFeel,
  type ComebackWeekOutcome,
} from '@/utils/comeback/comebackState';

export function AdaptiveComebackReview({
  outcome,
  startedAt,
  busy,
  onAnswer,
}: {
  outcome: ComebackWeekOutcome;
  startedAt: number;
  busy: boolean;
  onAnswer: (startedAt: number, calendarWeek: number, feel: ComebackFeel) => void;
}) {
  const { t, i18n } = useTranslation();
  const { start, end } = comebackWeekBounds(startedAt, outcome.calendarWeek);
  const date = new Intl.DateTimeFormat(i18n.language, { month: 'short', day: 'numeric' });
  const workout = outcome.workoutTarget > 0;
  const done = workout ? outcome.workoutCount : outcome.foodDays;
  const target = workout ? outcome.workoutTarget : outcome.foodTarget;
  const meets = outcomeMeetsTarget(outcome);
  const answer = (feel: ComebackFeel) => onAnswer(startedAt, outcome.calendarWeek, feel);

  return (
    <SkinBox
      className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
      testID="adaptive-comeback-review"
    >
      <Text className="text-base font-semibold text-text-primary">
        {t('weeklyReview.comebackCheckin.title')}
      </Text>
      <Text className="text-xs text-text-secondary">
        {date.format(start)} – {date.format(end - 1)}
      </Text>
      <Text className="text-lg font-semibold tabular-nums text-text-primary">
        {t(workout ? 'comeback.adaptive.workouts' : 'comeback.adaptive.foodDays', { done, target })}
      </Text>
      <Text className="text-sm text-text-secondary">
        {t(meets ? 'comeback.adaptive.advance' : 'comeback.adaptive.repeat')}
      </Text>
      {done > 0 ? (
        <View className="gap-2">
          <Text className="text-sm text-text-secondary">{t('comeback.adaptive.feel')}</Text>
          {COMEBACK_FEELS.map((feel) => (
            <ListRow key={feel} title={t(FEEL_LABEL_KEYS[feel])} disabled={busy} onPress={() => answer(feel)} />
          ))}
        </View>
      ) : (
        <Button
          label={t('comeback.adaptive.acknowledge')}
          variant="accent"
          size="md"
          width="full"
          disabled={busy}
          onPress={() => answer('right')}
        />
      )}
    </SkinBox>
  );
}
