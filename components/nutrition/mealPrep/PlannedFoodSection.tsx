import { CalendarDays, Check } from 'lucide-react-native';
import { View } from 'react-native';

import { getMealTypeOptions } from '@/components/nutrition/mealTypeOptions';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TextButton } from '@/components/theme/TextButton';
import { useTheme } from '@/hooks/useTheme';

import { PrepCaption, PrepCard, type PrepReservation, TODAY, usePrepText } from './mealPrepUi';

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
  const { tr, t, num } = usePrepText();
  const theme = useTheme();
  const planned = reservations.filter((item) => item.date === date && item.status === 'planned');
  if (planned.length === 0) return null;
  const labels = Object.fromEntries(
    getMealTypeOptions(theme, t).map(({ id, label }) => [id, label])
  );
  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <SectionLabel>
          {date === TODAY()
            ? tr('plannedToday', 'Planned today')
            : tr('plannedForDay', 'Planned for this day')}
        </SectionLabel>
        <TextButton label={tr('seePlan', 'See plan')} icon={CalendarDays} onPress={onOpen} />
      </View>
      {planned.map((item) => (
        <PrepCard
          key={item.id}
          icon={CalendarDays}
          title={item.name}
          detail={tr('plannedDayDescription', '{{meal}} · {{servings}} servings', {
            meal: labels[item.mealType],
            servings: num(item.servings),
          })}
        >
          <PrepCaption>{tr('notLogged', 'Not logged')}</PrepCaption>
          {date <= TODAY() && onLog ? (
            <TextButton
              label={tr('logPortion', 'Log portion')}
              icon={Check}
              onPress={() => onLog(item.id)}
            />
          ) : null}
        </PrepCard>
      ))}
    </View>
  );
}
