import { useRouter } from 'expo-router';
import { Check, CircleOff, Waves } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import {
  PlatedOptionCard,
  PlatedOptionIndicator,
  PlatedOptionTile,
} from '@/components/skin/PlatedOptionRow';
import { Button } from '@/components/theme/Button';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { CYCLE_TRACKING_CHOICES, type CycleTrackingMode } from '@/utils/cycle/trackingMode';
import { readPersonalizedSetup } from '@/utils/onboardingDraft';
import {
  onboardingProgress,
  personalizedCycleRoutes,
  personalizedCycleSetupRoute,
} from '@/utils/onboardingRoutes';
import { setCurrentOnboardingStep } from '@/utils/onboardingService';
import { isPlated } from '@/utils/skin';

export default function PersonalizedCycleScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();
  const { trackingFocus } = useSettings();
  const { step, total } = onboardingProgress('personalized', trackingFocus, 'cycleQuestion');

  const [menstruates, setMenstruates] = useState<CycleTrackingMode | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleContinue = async () => {
    if (menstruates === null) {
      return;
    }

    setIsSaving(true);
    try {
      await setCurrentOnboardingStep('/app/onboarding/personalized-cycle');
      const skipMusclogApi = (await readPersonalizedSetup()).skipMusclogApi === true;
      const routes = personalizedCycleRoutes(skipMusclogApi, trackingFocus);

      if (menstruates !== 'skip') {
        const nextRoute = encodeURIComponent(routes.afterCycle);
        router.navigate(
          personalizedCycleSetupRoute(menstruates, nextRoute, skipMusclogApi, trackingFocus)
        );
      } else {
        router.navigate(routes.direct);
      }
    } catch (e) {
      console.error('Error in personalized cycle screen:', e);
    } finally {
      setIsSaving(false);
    }
  };

  const options = CYCLE_TRACKING_CHOICES.map(({ value, labelKey, hintKey }) => ({
    value,
    label: t(labelKey),
    desc: t(hintKey),
    icon: value === 'skip' ? CircleOff : Waves,
  }));

  const footer = (
    <>
      <Button
        label={t('onboarding.personalizedCycle.continue')}
        onPress={handleContinue}
        variant="gradientCta"
        size="md"
        width="full"
        disabled={menstruates === null || isSaving}
        loading={isSaving}
      />
      <View style={{ height: theme.spacing.margin.md }} />
    </>
  );

  return (
    <OnboardingScrollScaffold
      header={<QuickSetupProgressBar current={step} total={total} />}
      footer={footer}
    >
      <View className="px-6 pt-6">
        <Text className="mb-1 text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
          {t('onboarding.personalizedCycle.title')}
        </Text>
        <Text
          className="mb-8"
          style={{
            color: theme.colors.text.secondary,
            fontSize: theme.typography.fontSize.sm,
          }}
        >
          {t('onboarding.personalizedCycle.subtitle')}
        </Text>

        <Text className="mb-4 text-lg font-semibold" style={{ color: theme.colors.text.primary }}>
          {t('cycle.personalize.question')}
        </Text>

        <View className="gap-3">
          {options.map((opt, index) => {
            const isSelected = menstruates === opt.value;
            if (plated) {
              return (
                <PlatedOptionCard
                  key={String(opt.value)}
                  index={index}
                  selected={isSelected}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  onPress={() => setMenstruates(opt.value)}
                >
                  {({ ink, inkSoft }) => (
                    <>
                      <View className="min-w-0 flex-1 flex-row items-center gap-3">
                        <PlatedOptionTile index={index} icon={opt.icon} />
                        <View className="min-w-0 flex-1">
                          <Text className="text-lg font-bold" style={[displayFont, { color: ink }]}>
                            {opt.label}
                          </Text>
                          <Text className="text-xs" style={{ color: inkSoft }}>
                            {opt.desc}
                          </Text>
                        </View>
                      </View>
                      <PlatedOptionIndicator selected={isSelected} round />
                    </>
                  )}
                </PlatedOptionCard>
              );
            }

            return (
              <Pressable
                key={String(opt.value)}
                onPress={() => setMenstruates(opt.value)}
                className="flex-row items-center justify-between gap-3 rounded-control px-4 py-4"
                style={{
                  backgroundColor: theme.colors.background.cardElevated,
                  borderWidth: 1.5,
                  borderColor: isSelected ? theme.colors.accent.primary : 'transparent',
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
              >
                <View className="min-w-0 flex-1 flex-row items-center gap-3">
                  <View
                    className="items-center justify-center rounded-full"
                    style={{
                      width: 36,
                      height: 36,
                      backgroundColor: isSelected
                        ? theme.colors.accent.primary + '22'
                        : theme.colors.background.card,
                    }}
                  >
                    <opt.icon
                      size={18}
                      color={isSelected ? theme.colors.accent.primary : theme.colors.text.secondary}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text
                      className="min-w-0 shrink font-semibold"
                      style={{
                        color: isSelected ? theme.colors.accent.primary : theme.colors.text.primary,
                        fontSize: theme.typography.fontSize.base,
                      }}
                    >
                      {opt.label}
                    </Text>
                    <Text
                      style={{
                        color: theme.colors.text.secondary,
                        fontSize: theme.typography.fontSize.xs,
                      }}
                    >
                      {opt.desc}
                    </Text>
                  </View>
                </View>

                <View
                  className="shrink-0 items-center justify-center rounded-full"
                  style={{
                    width: 24,
                    height: 24,
                    borderWidth: 2,
                    borderColor: isSelected
                      ? theme.colors.accent.primary
                      : theme.colors.border.light,
                    backgroundColor: isSelected ? theme.colors.accent.primary : 'transparent',
                  }}
                >
                  {isSelected ? <Check size={14} color={theme.colors.text.primary} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </OnboardingScrollScaffold>
  );
}
