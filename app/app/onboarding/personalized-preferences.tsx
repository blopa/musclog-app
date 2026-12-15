import { useRouter } from 'expo-router';
import { Check, User, Users } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { QuestionLabel } from '@/components/onboarding/QuestionLabel';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import {
  PlatedOptionCard,
  PlatedOptionIndicator,
  PlatedOptionTile,
} from '@/components/skin/PlatedOptionRow';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { TextInput } from '@/components/theme/TextInput';
import { tracksWorkouts } from '@/constants/trackingFocus';
import { type Gender } from '@/database/models/User';
import { SettingsService } from '@/database/services/SettingsService';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { inBackground } from '@/utils/inBackground';
import { mergePersonalizedSetup, readPersonalizedSetup } from '@/utils/onboardingDraft';
import { onboardingProgress } from '@/utils/onboardingRoutes';
import { setCurrentOnboardingStep } from '@/utils/onboardingService';
import { isPlated } from '@/utils/skin';

type Units = 'metric' | 'imperial';

export default function PersonalizedPreferencesScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();
  const { trackingFocus } = useSettings();
  const { step, total } = onboardingProgress('personalized', trackingFocus, 'preferences');

  const [units, setUnits] = useState<Units>('metric');
  const [gender, setGender] = useState<Gender>('male');
  const [fullName, setFullName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    inBackground(
      readPersonalizedSetup().then((saved) => {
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
      }),
      'PersonalizedPreferencesScreen.readPersonalizedSetup'
    );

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

      if (tracksWorkouts(trackingFocus)) {
        const { step: trainingStep } = onboardingProgress(
          'personalized',
          trackingFocus,
          'training'
        );
        router.navigate(
          `/app/onboarding/training-setup?mode=personalized&quickStep=${trainingStep}&quickTotal=${total}`
        );
      } else {
        router.navigate('/app/onboarding/personalized-experience');
      }
    } catch (e) {
      console.error('Error saving personalized preferences:', e);
    } finally {
      setIsSaving(false);
    }
  };

  const footer = (
    <>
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
    </>
  );

  return (
    <OnboardingScrollScaffold
      keyboardAware
      header={<QuickSetupProgressBar current={step} total={total} />}
      footer={footer}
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
          <QuestionLabel>{t('onboarding.personalizedPreferences.nameLabel')}</QuestionLabel>
          <TextInput
            label=""
            value={fullName}
            onChangeText={setFullName}
            placeholder={t('onboarding.personalizedPreferences.namePlaceholder')}
            icon={<User size={16} color={theme.colors.text.tertiary} />}
          />
        </View>

        <View className="mb-8 gap-3">
          <QuestionLabel>{t('onboarding.quickPreferences.unitSystem')}</QuestionLabel>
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
          <QuestionLabel>{t('onboarding.quickPreferences.gender')}</QuestionLabel>

          <SkinBox
            tone="info"
            className="rounded-control p-3"
            style={{ backgroundColor: theme.colors.background.cardElevated }}
          >
            <Text
              className="text-text-secondary"
              style={{
                fontSize: theme.typography.fontSize.xs,
                lineHeight: theme.typography.fontSize.xs * 1.6,
              }}
            >
              {t('onboarding.quickPreferences.genderNote')}
            </Text>
          </SkinBox>

          {genderOptions.map((opt, index) => {
            const isSelected = gender === opt.value;
            if (plated) {
              return (
                <PlatedOptionCard
                  key={opt.value}
                  index={index}
                  selected={isSelected}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  onPress={() => setGender(opt.value)}
                >
                  {({ ink }) => (
                    <>
                      <View className="min-w-0 flex-1 flex-row items-center gap-3">
                        <PlatedOptionTile
                          index={index}
                          icon={opt.value === 'other' ? Users : User}
                        />
                        <Text
                          className="min-w-0 shrink text-lg font-bold"
                          style={[displayFont, { color: ink }]}
                        >
                          {opt.label}
                        </Text>
                      </View>
                      <PlatedOptionIndicator selected={isSelected} round />
                    </>
                  )}
                </PlatedOptionCard>
              );
            }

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
                      color: isSelected ? theme.colors.accent.primary : theme.colors.text.primary,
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
    </OnboardingScrollScaffold>
  );
}
