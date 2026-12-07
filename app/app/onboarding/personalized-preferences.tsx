import { useRouter } from 'expo-router';
import { Check, User, Users } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomButtonWrapper } from '@/components/BottomButtonWrapper';
import { MasterLayout } from '@/components/MasterLayout';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import { Button } from '@/components/theme/Button';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { TextInput } from '@/components/theme/TextInput';
import { type Gender } from '@/database/models/User';
import { SettingsService } from '@/database/services/SettingsService';
import { useTheme } from '@/hooks/useTheme';
import { mergePersonalizedSetup, readPersonalizedSetup } from '@/utils/onboardingDraft';
import { PERSONALIZED_SETUP_STEPS, PERSONALIZED_STEP } from '@/utils/onboardingRoutes';
import { setCurrentOnboardingStep } from '@/utils/onboardingService';

type Units = 'metric' | 'imperial';

export default function PersonalizedPreferencesScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();

  const [units, setUnits] = useState<Units>('metric');
  const [gender, setGender] = useState<Gender>('male');
  const [fullName, setFullName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void readPersonalizedSetup()
      .then((saved) => {
        if (cancelled) {
          return;
        }

        if (saved.units) {
          setUnits(saved.units);
        }

        if (saved.gender) {
          setGender(saved.gender);
        }

        if (saved.fullName) {
          setFullName(saved.fullName);
        }
      })
      .catch((error) => {
        console.error(
          'Background task failed in app/app/onboarding/personalized-preferences.tsx:',
          error
        );
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const genderOptions: { value: Gender; label: string }[] = [
    { value: 'male', label: t('onboarding.quickPreferences.male') },
    { value: 'female', label: t('onboarding.quickPreferences.female') },
    { value: 'other', label: t('onboarding.quickPreferences.other') },
  ];

  const handleContinue = async () => {
    setIsSaving(true);
    try {
      await SettingsService.setUnits(units);

      await mergePersonalizedSetup({ fullName: fullName.trim(), gender, units });

      await setCurrentOnboardingStep('/app/onboarding/personalized-preferences');

      router.navigate(
        `/app/onboarding/training-setup?mode=personalized&quickStep=${PERSONALIZED_STEP.training}&quickTotal=${PERSONALIZED_SETUP_STEPS}`
      );
    } catch (e) {
      console.error('Error saving personalized preferences:', e);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <MasterLayout showNavigationMenu={false}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <QuickSetupProgressBar
          current={PERSONALIZED_STEP.preferences}
          total={PERSONALIZED_SETUP_STEPS}
        />

        <KeyboardAwareScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
          bottomOffset={16}
        >
          <View className="px-6 pt-6">
            <Text className="mb-1 text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
              {t('onboarding.quickPreferences.title')}
            </Text>
            <Text
              className="mb-8"
              style={{
                color: theme.colors.text.secondary,
                fontSize: theme.typography.fontSize.sm,
              }}
            >
              {t('onboarding.quickPreferences.subtitle')}
            </Text>

            <View className="mb-8 gap-3">
              <Text className="text-xs font-semibold" style={{ color: theme.colors.text.tertiary }}>
                {t('onboarding.personalizedPreferences.nameLabel')}
              </Text>
              <TextInput
                label=""
                value={fullName}
                onChangeText={setFullName}
                placeholder={t('onboarding.personalizedPreferences.namePlaceholder')}
                icon={<User size={16} color={theme.colors.text.tertiary} />}
              />
            </View>

            <View className="mb-8 gap-3">
              <Text className="text-xs font-semibold" style={{ color: theme.colors.text.tertiary }}>
                {t('onboarding.quickPreferences.unitSystem').toUpperCase()}
              </Text>
              <SegmentedControl
                options={[
                  { label: t('onboarding.quickPreferences.metric'), value: 'metric' },
                  { label: t('onboarding.quickPreferences.imperial'), value: 'imperial' },
                ]}
                value={units}
                onValueChange={(v) => setUnits(v as Units)}
                variant="gradient"
              />
            </View>

            <View className="gap-3">
              <Text className="text-xs font-semibold" style={{ color: theme.colors.text.tertiary }}>
                {t('onboarding.quickPreferences.gender').toUpperCase()}
              </Text>

              <View
                className="rounded-control p-3"
                style={{ backgroundColor: theme.colors.background.cardElevated }}
              >
                <Text
                  style={{
                    color: theme.colors.text.secondary,
                    fontSize: theme.typography.fontSize.xs,
                    lineHeight: theme.typography.fontSize.xs * 1.6,
                  }}
                >
                  {t('onboarding.quickPreferences.genderNote')}
                </Text>
              </View>

              {genderOptions.map((opt) => {
                const isSelected = gender === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setGender(opt.value)}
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
                        {opt.value === 'other' ? (
                          <Users
                            size={18}
                            color={
                              isSelected ? theme.colors.accent.primary : theme.colors.text.secondary
                            }
                          />
                        ) : (
                          <User
                            size={18}
                            color={
                              isSelected ? theme.colors.accent.primary : theme.colors.text.secondary
                            }
                          />
                        )}
                      </View>
                      <Text
                        className="min-w-0 shrink font-semibold"
                        style={{
                          color: isSelected
                            ? theme.colors.accent.primary
                            : theme.colors.text.primary,
                          fontSize: theme.typography.fontSize.base,
                        }}
                      >
                        {opt.label}
                      </Text>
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
        </KeyboardAwareScrollView>

        <BottomButtonWrapper>
          <Button
            label={t('onboarding.quickPreferences.continue')}
            onPress={handleContinue}
            variant="gradientCta"
            size="md"
            width="full"
            disabled={isSaving}
            loading={isSaving}
          />
          <View style={{ height: theme.spacing.margin.md }} />
        </BottomButtonWrapper>
      </SafeAreaView>
    </MasterLayout>
  );
}
