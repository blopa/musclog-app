import { CalendarDays, Check } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/theme/Button';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TextButton } from '@/components/theme/TextButton';

import { PrepItemCard, PrepNote, type PrepReservation, TODAY, usePrepFormat } from './mealPrepUi';

export function PlannedFoodSection({
  date,
  reservations,
  onOpen,
  onLog,
}: {
  date: string;
  reservations: PrepReservation[];
  onOpen: () => void;
  onLog?: (reservationId: string) => void;
}) {
  const { t, servings, mealOption } = usePrepFormat();
  const planned = reservations.filter((item) => item.date === date && item.status === 'planned');
  if (planned.length === 0) {
    return null;
  }

  const canLog = date <= TODAY() && onLog !== undefined;

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <SectionLabel>
          {date === TODAY() ? t('meals.prep.plannedToday') : t('meals.prep.plannedForDay')}
        </SectionLabel>
        <TextButton label={t('meals.prep.seePlan')} icon={CalendarDays} onPress={onOpen} />
      </View>
      {planned.map((item) => {
        const option = mealOption(item.mealType);

        return (
          <PrepItemCard
            key={item.id}
            icon={option.icon as typeof Check}
            iconColor={option.iconColor}
            iconBackground={option.iconBgColor}
            title={item.name}
            subtitle={t('meals.prep.plannedSubtitle', {
              meal: option.label,
              servings: servings(item.servings),
            })}
          >
            <PrepNote>{t('meals.prep.notLogged')}</PrepNote>
            {canLog ? (
              <Button
                label={t('meals.prep.logPortion')}
                icon={Check}
                size="sm"
                variant="gradientCta"
                width="full"
                onPress={() => onLog(item.id)}
              />
            ) : null}
          </PrepItemCard>
        );
      })}
    </View>
  );
}
