import { CalendarCheck, Dumbbell, type LucideIcon, Utensils } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { Sticker } from 'platework/src/skin/Sticker';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { LoggyPose, useLoggyVisible } from '@/components/LoggyPose';
import { useTheme } from '@/hooks/useTheme';

const WELCOME_POSE_HEIGHT = 128;

type WelcomePoint = {
  key: string;
  icon: LucideIcon;
  textKey: string;
  shownWhen: (focus: { showTraining: boolean; showNutrition: boolean }) => boolean;
};

const POINTS: readonly WelcomePoint[] = [
  {
    key: 'training',
    icon: Dumbbell,
    textKey: 'weeklyReview.welcome.training',
    shownWhen: ({ showTraining }) => showTraining,
  },
  {
    key: 'nutrition',
    icon: Utensils,
    textKey: 'weeklyReview.welcome.nutrition',
    shownWhen: ({ showNutrition }) => showNutrition,
  },
  {
    key: 'control',
    icon: CalendarCheck,
    textKey: 'weeklyReview.welcome.control',
    shownWhen: () => true,
  },
];

export function WeeklyReviewWelcome({
  weekdayLabel,
  showTraining,
  showNutrition,
  onClose,
}: {
  weekdayLabel: string;
  showTraining: boolean;
  showNutrition: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const showLoggy = useLoggyVisible();

  return (
    <BottomPopUp
      visible
      onClose={onClose}
      title={t('weeklyReview.welcome.title')}
      subtitle={t('weeklyReview.welcome.subtitle')}
      footer={<Button label={t('weeklyReview.welcome.cta')} width="full" onPress={onClose} />}
    >
      <View className="gap-4 pb-4" testID="weekly-review-welcome">
        {showLoggy ? (
          <View className="items-center">
            <LoggyPose pose="pointing" height={WELCOME_POSE_HEIGHT} />
          </View>
        ) : null}
        {POINTS.filter(({ shownWhen }) => shownWhen({ showTraining, showNutrition })).map(
          ({ key, icon: Icon, textKey }) => (
            <View key={key} className="flex-row items-start gap-3">
              <Sticker
                size={theme.size['10']}
                flatClassName="h-10 w-10 items-center justify-center rounded-control bg-tint-primary"
                flatInk={theme.colors.accent.primary}
              >
                {(ink) => <Icon size={theme.iconSize.md} color={ink} />}
              </Sticker>
              <Text className="flex-1 text-sm text-text-secondary">
                {t(textKey, { weekday: weekdayLabel })}
              </Text>
            </View>
          )
        )}
      </View>
    </BottomPopUp>
  );
}
