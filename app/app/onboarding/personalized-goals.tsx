import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useOptionColumns } from 'platework/src/hooks/useOptionColumns';
import {
  PlatedOptionCard,
  PlatedOptionIndicator,
  PlatedOptionTile,
} from 'platework/src/skin/PlatedOptionRow';
import { isPlated } from 'platework/src/theme/skin';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { FITNESS_OPTIONS, WEIGHT_OPTIONS } from '@/components/onboarding/onboardingOptions';
import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { QuestionLabel } from '@/components/onboarding/QuestionLabel';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import { type FitnessGoal, type WeightGoal } from '@/database/models/User';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { mergePersonalizedSetup, readPersonalizedSetup } from '@/utils/onboardingDraft';
import { onboardingProgress, routeAfter, toHref } from '@/utils/onboardingRoutes';
import { setCurrentOnboardingStep } from '@/utils/onboardingService';

const PLATED_OPTION_CHROME = 136;

export default function PersonalizedGoalsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();
  const { columns, onGridLayout } = useOptionColumns(
    FITNESS_OPTIONS.map((opt) => t(opt.labelKey)),
    {
      fontSize: plated ? theme.typography.fontSize.base : theme.typography.fontSize.sm,
      chrome: plated ? PLATED_OPTION_CHROME : 81,
      gap: 16,
    }
  );
  const router = useRouter();
  const { trackingFocus } = useSettings();
  const { step, total } = onboardingProgress('personalized', trackingFocus, 'goals');

  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>('general');
  const [weightGoal, setWeightGoal] = useState<WeightGoal>('maintain');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    inBackground(
      readPersonalizedSetup().then((saved) => {
        if (cancelled) {
          return;
        }

        if (saved.fitnessGoal) {
          setFitnessGoal(saved.fitnessGoal);
        }

        if (saved.weightGoal) {
          setWeightGoal(saved.weightGoal);
        }
      }),
      'PersonalizedGoalsScreen.readPersonalizedSetup'
    );

    return () => {
      cancelled = true;
    };
  }, []);

  const handleContinue = async () => {
    setIsSaving(true);
    try {
      await mergePersonalizedSetup({ fitnessGoal, weightGoal });

      await setCurrentOnboardingStep('/app/onboarding/personalized-goals');
      router.navigate(toHref(routeAfter('personalized', trackingFocus, 'goals')));
    } catch (e) {
      handleError(e, 'personalizedGoals.handleContinue', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const footer = (
    <>
      <Button
        label={t('onboarding.quickGoals.continue')}
        onPress={handleContinue}
        variant="gradientCta"
        size="md"
        width="full"
        disabled={isSaving}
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
          {t('onboarding.quickGoals.title')}
        </Text>
        <Text
          className="mb-8"
          style={{
            color: theme.colors.text.secondary,
            fontSize: theme.typography.fontSize.sm,
          }}
        >
          {t('onboarding.quickGoals.subtitle')}
        </Text>

        <View className="mb-8 gap-3">
          <QuestionLabel>{t('onboarding.quickGoals.fitnessFocus')}</QuestionLabel>

          <View className="flex-row flex-wrap gap-3" onLayout={onGridLayout}>
            {FITNESS_OPTIONS.map((opt, index) => {
              const isSelected = fitnessGoal === opt.value;
              const iconColor = isSelected
                ? theme.colors.accent.primary
                : theme.colors.text.secondary;
              if (plated) {
                return (
                  <View key={opt.value} style={{ width: columns === 2 ? '47%' : '100%' }}>
                    <PlatedOptionCard
                      index={index}
                      selected={isSelected}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isSelected }}
                      onPress={() => setFitnessGoal(opt.value)}
                    >
                      {({ ink }) => (
                        <>
                          <View className="min-w-0 flex-1 flex-row items-center gap-2">
                            <PlatedOptionTile index={index} icon={opt.icon} />
                            <Text
                              className="min-w-0 shrink text-base font-semibold"
                              style={[displayFont, { color: ink }]}
                            >
                              {t(opt.labelKey)}
                            </Text>
                          </View>
                          <PlatedOptionIndicator selected={isSelected} round />
                        </>
                      )}
                    </PlatedOptionCard>
                  </View>
                );
              }

              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setFitnessGoal(opt.value)}
                  style={{
                    width: columns === 2 ? '47%' : '100%',
                    backgroundColor: theme.colors.background.cardElevated,
                    borderRadius: theme.borderRadius.xl,
                    borderWidth: 1.5,
                    borderColor: isSelected ? theme.colors.accent.primary : 'transparent',
                    paddingVertical: 16,
                    paddingHorizontal: 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                >
                  <View className="min-w-0 flex-1 flex-row items-center gap-2">
                    <opt.icon size={18} color={iconColor} />
                    <Text
                      className="min-w-0 shrink font-semibold"
                      style={{
                        color: isSelected ? theme.colors.accent.primary : theme.colors.text.primary,
                        fontSize: theme.typography.fontSize.sm,
                      }}
                    >
                      {t(opt.labelKey)}
                    </Text>
                  </View>
                  <View
                    style={{
                      flexShrink: 0,
                      width: 20,
                      height: 20,
                      borderRadius: 10,
                      borderWidth: 2,
                      borderColor: isSelected
                        ? theme.colors.accent.primary
                        : theme.colors.border.light,
                      backgroundColor: isSelected ? theme.colors.accent.primary : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {isSelected ? <Check size={12} color={theme.colors.text.onAccent} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className="gap-3">
          <QuestionLabel required>{t('onboarding.quickGoals.weightGoal')}</QuestionLabel>

          <View className={plated ? 'gap-3' : 'flex-row gap-3'}>
            {WEIGHT_OPTIONS.map((opt, index) => {
              const isSelected = weightGoal === opt.value;
              const iconColor = isSelected
                ? theme.colors.accent.primary
                : theme.colors.text.secondary;
              if (plated) {
                return (
                  <View key={opt.value}>
                    <PlatedOptionCard
                      index={index}
                      selected={isSelected}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isSelected }}
                      onPress={() => setWeightGoal(opt.value)}
                    >
                      {({ ink }) => (
                        <>
                          <View className="min-w-0 flex-1 flex-row items-center gap-2">
                            <PlatedOptionTile index={index} icon={opt.icon} />
                            <Text
                              className="min-w-0 shrink text-base font-semibold"
                              style={[displayFont, { color: ink }]}
                            >
                              {t(opt.labelKey)}
                            </Text>
                          </View>
                          <PlatedOptionIndicator selected={isSelected} round />
                        </>
                      )}
                    </PlatedOptionCard>
                  </View>
                );
              }

              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setWeightGoal(opt.value)}
                  className="flex-1 items-center justify-center rounded-control py-4"
                  style={{
                    backgroundColor: theme.colors.background.cardElevated,
                    borderWidth: 1.5,
                    borderColor: isSelected ? theme.colors.accent.primary : 'transparent',
                    gap: 6,
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                >
                  <opt.icon size={20} color={iconColor} />
                  <Text
                    className="font-semibold"
                    style={{
                      color: isSelected ? theme.colors.accent.primary : theme.colors.text.primary,
                      fontSize: theme.typography.fontSize.sm,
                    }}
                  >
                    {t(opt.labelKey)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </OnboardingScrollScaffold>
  );
}
