import { CalendarDays, Check } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { View } from 'react-native';

import {
  PrepEmpty,
  PrepItemCard,
  PrepNote,
  type PrepReservation,
  shiftDay,
  TODAY,
  usePrepFormat,
  WeekNavigator,
} from './mealPrepUi';

type PlanTabProps = {
  start: string;
  onStartChange: (start: string) => void;
  plans: PrepReservation[];
  enabled: boolean;
  onLog: (plan: PrepReservation) => void;
  onMenu: (plan: PrepReservation) => void;
};

export function PlanTab({ start, onStartChange, plans, enabled, onLog, onMenu }: PlanTabProps) {
  const { t, dayLabel, dateLabel, servings, mealOption } = usePrepFormat();
  const end = shiftDay(start, 6);
  const inRange = plans
    .filter((plan) => plan.date >= start && plan.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date));
  const days = [...new Set(inRange.map((plan) => plan.date))];
  const today = TODAY();

  return (
    <View className="gap-5">
      <WeekNavigator start={start} onChange={onStartChange} />
      {enabled ? null : <PrepNote tone="warning">{t('meals.prep.pausedPlanning')}</PrepNote>}
      {days.length === 0 ? (
        <PrepEmpty
          icon={CalendarDays}
          title={t('meals.prep.noPlans')}
          description={t('meals.prep.noPlansHelp')}
        />
      ) : (
        days.map((date) => (
          <View key={date} className="gap-3">
            <SectionLabel>{dayLabel(date)}</SectionLabel>
            {inRange
              .filter((plan) => plan.date === date)
              .map((plan) => {
                const option = mealOption(plan.mealType);
                const canLog = enabled && plan.date <= today;
                return (
                  <PrepItemCard
                    key={plan.id}
                    testID={`plan-${plan.id}`}
                    icon={option.icon as typeof Check}
                    iconColor={option.iconColor}
                    iconBackground={option.iconBgColor}
                    title={plan.name}
                    subtitle={t('meals.prep.plannedSubtitle', {
                      meal: option.label,
                      servings: servings(plan.servings),
                    })}
                    menuLabel={t('meals.prep.planOptions', { name: plan.name })}
                    onMenuPress={enabled ? () => onMenu(plan) : undefined}
                  >
                    <PrepNote>
                      {plan.batchId ? t('meals.prep.reservedBatch') : t('meals.prep.plannedRecipe')}
                    </PrepNote>
                    {plan.note ? <PrepNote>{plan.note}</PrepNote> : null}
                    {canLog ? (
                      <Button
                        label={t('meals.prep.logPortion')}
                        icon={Check}
                        size="sm"
                        variant="gradientCta"
                        width="full"
                        onPress={() => onLog(plan)}
                      />
                    ) : (
                      <PrepNote>
                        {t('meals.prep.logOnDay', { date: dateLabel(plan.date) })}
                      </PrepNote>
                    )}
                  </PrepItemCard>
                );
              })}
          </View>
        ))
      )}
      {days.length > 0 ? <PrepNote>{t('meals.prep.plannedNotLogged')}</PrepNote> : null}
    </View>
  );
}
