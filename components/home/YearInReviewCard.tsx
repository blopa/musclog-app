import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { IconButton } from 'platework/src/components/IconButton';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { LoggyPose, useLoggyVisible } from '@/components/LoggyPose';
import { SETTINGS } from '@/constants/settingDefinitions';
import { YEAR_IN_REVIEW_ROUTE } from '@/constants/yearInReviewRoute';
import { YearInReviewRepository } from '@/database/repositories/YearInReviewRepository';
import { SettingsService } from '@/database/services/SettingsService';
import { useLocalToday } from '@/hooks/useLocalToday';
import { handleError } from '@/utils/handleError';
import { yearReviewSeason } from '@/utils/yearInReview/season';

const POSE_HEIGHT = 88;

export function YearInReviewCard() {
  const { t } = useTranslation();
  const showLoggy = useLoggyVisible();
  const router = useRouter();
  const today = useLocalToday();
  const season = useMemo(() => yearReviewSeason(new Date(today)), [today]);
  const [offerYear, setOfferYear] = useKeyedState<number | null>(
    () => null,
    [season.year, season.active]
  );

  useEffect(() => {
    let cancelled = false;
    if (!season.active) {
      return;
    }

    const decideOffer = async () => {
      try {
        const [dismissedYear, hasSession] = await Promise.all([
          SettingsService.get(SETTINGS.yearReviewDismissedYear),
          YearInReviewRepository.hasCompletedSession(season.year),
        ]);
        if (!cancelled && hasSession && dismissedYear !== season.year) {
          setOfferYear(season.year);
        }
      } catch (error: unknown) {
        handleError(error, 'yearInReviewCard');
      }
    };

    void decideOffer();

    return () => {
      cancelled = true;
    };
  }, [season.active, season.year]);

  if (offerYear === null) {
    return null;
  }

  const dismiss = () => {
    setOfferYear(null);
    void SettingsService.set(SETTINGS.yearReviewDismissedYear, offerYear);
  };

  return (
    <SkinBox
      className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
      testID="year-in-review-card"
    >
      <View className="flex-row items-center gap-3">
        <View className="min-w-0 flex-1 gap-1 pr-6">
          <Text className="text-base font-semibold text-text-primary">
            {t('yearInReview.homeCard.title', { year: String(offerYear) })}
          </Text>
          <Text className="text-sm text-text-secondary">{t('yearInReview.homeCard.body')}</Text>
        </View>
        {showLoggy ? <LoggyPose pose="wave" height={POSE_HEIGHT} /> : null}
      </View>
      <Button
        label={t('yearInReview.homeCard.open')}
        variant="accent"
        size="md"
        width="full"
        onPress={() => router.push(`${YEAR_IN_REVIEW_ROUTE}?year=${offerYear}`)}
        testID="year-in-review-open"
      />
      <View className="absolute right-1 top-1">
        <IconButton
          icon={X}
          variant="ghost"
          size="sm"
          accessibilityLabel={t('yearInReview.homeCard.dismiss')}
          onPress={dismiss}
        />
      </View>
    </SkinBox>
  );
}
