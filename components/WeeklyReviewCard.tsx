import { useRouter } from 'expo-router';
import { CalendarCheck, CalendarClock, ChevronRight } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { Sticker } from 'platework/src/skin/Sticker';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { WEEKLY_REVIEW_ROUTE } from '@/constants/weeklyReviewRoute';
import { useTheme } from '@/hooks/useTheme';
import { useWeeklyReviewStatus } from '@/hooks/useWeeklyReviewStatus';

type WeeklyReviewCardProps = {
  compact?: boolean;
  quietUntilReady?: boolean;
};

export function WeeklyReviewCard({
  compact = false,
  quietUntilReady = false,
}: WeeklyReviewCardProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const status = useWeeklyReviewStatus();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const day = (value: number) =>
    new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(value);
  const ready = !!status?.ready;

  let detail = '';
  let statusLabel = '';
  if (status?.ready) {
    detail = t('weeklyReview.cardWeek', { start: day(status.start), end: day(status.end - 1) });
    statusLabel = t('weeklyReview.ready');
  } else if (status) {
    detail = t('weeklyReview.next', {
      date: new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }).format(status.next),
    });
    statusLabel = status.reviewed ? t('weeklyReview.reviewed') : t('weeklyReview.upcoming');
  }

  const accessibilityLabel = [t('weeklyReview.title'), statusLabel].filter(Boolean).join(', ');

  const Icon = ready ? CalendarCheck : CalendarClock;
  const { skin } = theme;
  const plated = isPlated(skin);
  let surfaceClass = 'active:opacity-70';
  if (!plated) {
    surfaceClass = ready
      ? 'border active:opacity-70 border-accent-primary bg-tint-primary'
      : 'border active:opacity-70 border-border-light bg-bg-card';
  }

  if (quietUntilReady && !ready) {
    return (
      <SkinPressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={() => router.push(WEEKLY_REVIEW_ROUTE)}
        className="min-h-11 flex-row items-center gap-3 active:opacity-70"
        platedClassName="min-h-12 flex-row items-center gap-3 px-3 py-2"
        testID="weekly-review-entry"
      >
        <Icon size={theme.iconSize.md} color={theme.colors.text.secondary} />
        <Text className="text-sm font-semibold text-text-primary">{t('weeklyReview.title')}</Text>
        {detail ? (
          <Text className="min-w-0 flex-1 text-sm text-text-secondary" numberOfLines={1}>
            {detail}
          </Text>
        ) : (
          <View className="flex-1" />
        )}
        <ChevronIndicator
          icon={ChevronRight}
          size={theme.iconSize.sm}
          color={theme.colors.text.tertiary}
        />
      </SkinPressable>
    );
  }

  const card = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => router.push(WEEKLY_REVIEW_ROUTE)}
      className={`flex-row items-center gap-3 rounded-card ${surfaceClass} ${compact ? 'min-h-14 px-3 py-2' : 'p-4'}`}
      testID="weekly-review-entry"
    >
      <Sticker
        size={compact ? theme.size['8'] : theme.size['10']}
        tone={ready ? 'primary' : 'lilac'}
        flatClassName={`items-center justify-center rounded-control ${ready ? 'bg-accent-primary' : 'bg-bg-tint'} ${compact ? 'h-9 w-9' : 'h-11 w-11'}`}
        flatInk={ready ? theme.colors.text.onAccent : theme.colors.text.secondary}
      >
        {(ink) => <Icon size={compact ? theme.iconSize.sm : theme.iconSize.md} color={ink} />}
      </Sticker>
      <View className="min-w-0 flex-1 gap-1">
        <Text className={`font-semibold text-text-primary ${compact ? 'text-sm' : 'text-base'}`}>
          {t('weeklyReview.title')}
        </Text>
        <View className="min-h-5 flex-row flex-wrap items-center" style={{ gap: 6 }}>
          {statusLabel ? (
            <View
              className={`flex-row items-center rounded-tag px-2 py-0.5 ${ready ? 'bg-accent-primary' : 'bg-bg-tint'}`}
              style={{ gap: 4 }}
            >
              <Text
                className={`text-xs font-semibold ${ready ? 'text-text-on-accent' : 'text-text-secondary'}`}
              >
                {statusLabel}
              </Text>
            </View>
          ) : null}
          {detail ? (
            <Text className="text-xs text-text-secondary" numberOfLines={1}>
              {detail}
            </Text>
          ) : null}
        </View>
        {!compact && ready ? (
          <Text className="text-xs text-text-tertiary">{t('weeklyReview.cardHint')}</Text>
        ) : null}
      </View>
      <ChevronIndicator
        icon={ChevronRight}
        size={theme.iconSize.md}
        color={theme.colors.text.tertiary}
      />
    </Pressable>
  );

  return plated ? (
    <SkinSurface
      tone="dark"
      plate="sm"
      outline="regular"
      faceStyle={ready && plated ? { borderColor: skin.tones.primary.fill } : undefined}
      decor={[{ shape: 'sparks', tone: 'primary', anchor: 'topRight', size: 22 }]}
    >
      {card}
    </SkinSurface>
  ) : (
    card
  );
}
