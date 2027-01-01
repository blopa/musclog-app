import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from 'platework/src/components/Button';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { LocalModelCard } from '@/components/localModels/LocalModelCard';
import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { useCanReadText } from '@/hooks/useCanReadText';
import { useLocalModel } from '@/hooks/useLocalModel';
import { useTheme } from '@/hooks/useTheme';
import { localTextReaderStore } from '@/services/localModels/modelStore';
import { isTransferState } from '@/utils/localModels/install';
import { toHref } from '@/utils/onboardingRoutes';

const NO_PROJECTOR = { withProjector: false };

export default function LabelReaderScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const canReadText = useCanReadText();
  const { state } = useLocalModel(localTextReaderStore);
  const { nextRoute, aiReadsPhotos } = useLocalSearchParams<{
    nextRoute?: string;
    aiReadsPhotos?: string;
  }>();
  const introKey = aiReadsPhotos
    ? 'textReader.onboarding.introWithAi'
    : 'textReader.onboarding.intro';

  let continueKey = 'textReader.onboarding.later';
  if (canReadText) {
    continueKey = 'textReader.onboarding.continue';
  } else if (isTransferState(state) && state.kind !== 'paused') {
    continueKey = 'textReader.onboarding.continueWhileDownloading';
  }

  return (
    <OnboardingScrollScaffold
      footer={
        <Button
          testID="label-reader-continue"
          label={t(continueKey)}
          variant={canReadText ? 'accent' : 'outline'}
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
            {t('textReader.onboarding.heading')}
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

        <LocalModelCard store={localTextReaderStore} variant="reader" selection={NO_PROJECTOR} />
      </View>
    </OnboardingScrollScaffold>
  );
}
