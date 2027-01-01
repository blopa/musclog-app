import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from 'platework/src/components/Button';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { TextReaderCards } from '@/components/localModels/TextReaderCards';
import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { useHasDownloadedReader } from '@/hooks/useHasDownloadedReader';
import { useLocalModel } from '@/hooks/useLocalModel';
import { useTheme } from '@/hooks/useTheme';
import { localTextReaderStores } from '@/services/localModels/modelStore';
import { isTextReaderRequired } from '@/services/textReader';
import { isTransferState } from '@/utils/localModels/install';
import { toHref } from '@/utils/onboardingRoutes';

export default function LabelReaderScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const hasReader = useHasDownloadedReader();
  const large = useLocalModel(localTextReaderStores.large);
  const small = useLocalModel(localTextReaderStores.small);
  const isFetching = [large.state, small.state].some(
    (state) => isTransferState(state) && state.kind !== 'paused'
  );
  const { nextRoute, aiReadsPhotos } = useLocalSearchParams<{
    nextRoute?: string;
    aiReadsPhotos?: string;
  }>();
  let headingKey = 'textReader.onboarding.upgradeHeading';
  let introKey = 'textReader.onboarding.upgradeIntro';
  if (isTextReaderRequired) {
    headingKey = 'textReader.onboarding.heading';
    introKey = aiReadsPhotos ? 'textReader.onboarding.introWithAi' : 'textReader.onboarding.intro';
  }

  let continueKey = 'textReader.onboarding.later';
  if (hasReader) {
    continueKey = 'textReader.onboarding.continue';
  } else if (isFetching) {
    continueKey = 'textReader.onboarding.continueWhileDownloading';
  }

  return (
    <OnboardingScrollScaffold
      footer={
        <Button
          testID="label-reader-continue"
          label={t(continueKey)}
          variant={hasReader ? 'accent' : 'outline'}
          size="lg"
          width="full"
          onPress={() => router.navigate(toHref(nextRoute || '/app'))}
        />
      }
    >
      <View className="gap-6 px-6 pt-12">
        <View className="gap-3">
          <Text
            accessibilityRole="header"
            className="font-bold"
            style={{
              color: theme.colors.text.primary,
              fontSize: theme.typography.fontSize['3xl'],
              lineHeight: theme.typography.fontSize['3xl'] * 1.2,
            }}
          >
            {t(headingKey)}
          </Text>
          <Text
            style={{
              color: theme.colors.text.secondary,
              fontSize: theme.typography.fontSize.base,
              lineHeight: theme.typography.fontSize.base * 1.45,
            }}
          >
            {t(introKey)}
          </Text>
        </View>

        <TextReaderCards />
      </View>
    </OnboardingScrollScaffold>
  );
}
