import { CalendarDays, Check, type LucideIcon } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { IconBadge } from 'platework/src/components/IconBadge';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { isPlated } from 'platework/src/theme/skin';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import {
  type PrepReservation,
  TODAY,
  usePrepFormat,
} from '@/components/nutrition/mealPrep/mealPrepUi';
import { useTheme } from '@/hooks/useTheme';

type PlannedMealsModalProps = {
  visible: boolean;
  onClose: () => void;
  date: string;
  meals: PrepReservation[];
  onLog?: (reservationId: string) => void;
  onOpenPlanner: () => void;
};

export function PlannedMealsModal({
  visible,
  onClose,
  date,
  meals,
  onLog,
  onOpenPlanner,
}: PlannedMealsModalProps) {
  const { t, servings, mealOption } = usePrepFormat();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);
  const canLog = date <= TODAY() && onLog !== undefined;

  return (
    <BottomPopUp
      visible={visible}
      onClose={onClose}
      title={t('meals.prep.plannedMeals')}
      subtitle={t('meals.prep.plannedNotLogged')}
      footer={
        <Button
          label={t('meals.prep.seePlan')}
          icon={CalendarDays}
          variant="secondary"
          width="full"
          onPress={onOpenPlanner}
        />
      }
    >
      <View className="gap-3">
        {meals.map((item) => {
          const option = mealOption(item.mealType);

          return (
            <GenericCard key={item.id} variant="flat">
              <View
                className="flex-row flex-wrap items-center gap-3 p-3"
                testID={`planned-meal-${item.id}`}
              >
                <IconBadge
                  icon={option.icon as LucideIcon}
                  tone="primary"
                  size={theme.size['10']}
                  color={option.iconColor}
                  backgroundColor={option.iconBgColor}
                  radius={theme.borderRadius.control}
                />
                <View className="min-w-0 grow basis-[96px]">
                  <Text
                    className="text-base font-semibold text-text-primary"
                    style={plated ? displayFont : undefined}
                    numberOfLines={2}
                  >
                    {item.name}
                  </Text>
                  <Text className="text-sm text-text-secondary">
                    {t('meals.prep.plannedSubtitle', {
                      meal: option.label,
                      servings: servings(item.servings),
                    })}
                  </Text>
                </View>
                {canLog ? (
                  <View className="shrink-0">
                    <Button
                      label={t('meals.prep.logPortion')}
                      icon={Check}
                      size="sm"
                      onPress={() => onLog(item.id)}
                    />
                  </View>
                ) : null}
              </View>
            </GenericCard>
          );
        })}
      </View>
    </BottomPopUp>
  );
}
