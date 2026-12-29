import { useRouter } from 'expo-router';
import {
  Award,
  BookOpen,
  Check,
  Flame,
  Gauge,
  LucideIcon,
  Trophy,
  Wind,
  Zap,
} from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import {
  PlatedOptionCard,
  PlatedOptionIndicator,
  PlatedOptionTile,
} from 'platework/src/skin/PlatedOptionRow';
import { isPlated } from 'platework/src/theme/skin';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { QuestionLabel } from '@/components/onboarding/QuestionLabel';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import { type LiftingExperience } from '@/database/models/User';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { type ActivityLevel } from '@/utils/aiOnboarding/contract';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { mergePersonalizedSetup, readPersonalizedSetup } from '@/utils/onboardingDraft';
import { onboardingProgress, routeAfter, toHref } from '@/utils/onboardingRoutes';
import { setCurrentOnboardingStep } from '@/utils/onboardingService';

type ChoiceOption = { labelKey: string; descKey: string; icon: LucideIcon };

type ExperienceOption = ChoiceOption & { value: LiftingExperience };

type ActivityOption = ChoiceOption & { value: ActivityLevel };

const EXPERIENCE_OPTIONS: ExperienceOption[] = [
  {
    value: 'beginner',
    labelKey: 'onboarding.personalizedExperience.beginner',
    descKey: 'onboarding.personalizedExperience.beginnerDesc',
    icon: BookOpen,
  },
  {
    value: 'intermediate',
    labelKey: 'onboarding.personalizedExperience.intermediate',
    descKey: 'onboarding.personalizedExperience.intermediateDesc',
    icon: Award,
  },
  {
    value: 'advanced',
    labelKey: 'onboarding.personalizedExperience.advanced',
    descKey: 'onboarding.personalizedExperience.advancedDesc',
    icon: Trophy,
  },
];

const ACTIVITY_OPTIONS: ActivityOption[] = [
  {
    value: 1,
    labelKey: 'onboarding.personalizedExperience.sedentary',
    descKey: 'onboarding.personalizedExperience.sedentaryDesc',
    icon: Wind,
  },
  {
    value: 2,
    labelKey: 'onboarding.personalizedExperience.lightlyActive',
    descKey: 'onboarding.personalizedExperience.lightlyActiveDesc',
    icon: Gauge,
  },
  {
    value: 3,
    labelKey: 'onboarding.personalizedExperience.moderatelyActive',
    descKey: 'onboarding.personalizedExperience.moderatelyActiveDesc',
    icon: Flame,
  },
  {
    value: 4,
    labelKey: 'onboarding.personalizedExperience.veryActive',
    descKey: 'onboarding.personalizedExperience.veryActiveDesc',
    icon: Zap,
  },
  {
    value: 5,
    labelKey: 'onboarding.personalizedExperience.extremelyActive',
    descKey: 'onboarding.personalizedExperience.extremelyActiveDesc',
    icon: Trophy,
  },
];

function ChoiceRow({
  option,
  isSelected,
  onPress,
  index,
}: {
  option: ChoiceOption;
  isSelected: boolean;
  onPress: () => void;
  index: number;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isCramped = useIsCramped();
  const displayFont = useDisplayFont();
  const Icon = option.icon;

  if (isPlated(theme.skin)) {
    return (
      <PlatedOptionCard
        index={index}
        selected={isSelected}
        accessibilityRole="radio"
        accessibilityState={{ checked: isSelected }}
        onPress={onPress}
      >
        {({ ink, inkSoft }) => (
          <>
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              {isCramped ? null : <PlatedOptionTile index={index} icon={Icon} />}
              <View className="min-w-0 flex-1">
                <Text className="text-lg font-bold" style={[displayFont, { color: ink }]}>
                  {t(option.labelKey)}
                </Text>
                <Text className="text-xs" style={{ color: inkSoft }}>
                  {t(option.descKey)}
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
      onPress={onPress}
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
        {isCramped ? null : (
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
            <Icon
              size={18}
              color={isSelected ? theme.colors.accent.primary : theme.colors.text.secondary}
            />
          </View>
        )}
        <View className="min-w-0 flex-1">
          <Text
            className="font-semibold"
            style={{
              color: isSelected ? theme.colors.accent.primary : theme.colors.text.primary,
              fontSize: theme.typography.fontSize.base,
            }}
          >
            {t(option.labelKey)}
          </Text>
          <Text
            style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.xs }}
          >
            {t(option.descKey)}
          </Text>
        </View>
      </View>

      <View
        className="shrink-0 items-center justify-center rounded-full"
        style={{
          width: 24,
          height: 24,
          borderWidth: 2,
          borderColor: isSelected ? theme.colors.accent.primary : theme.colors.border.light,
          backgroundColor: isSelected ? theme.colors.accent.primary : 'transparent',
        }}
      >
        {isSelected ? <Check size={14} color={theme.colors.text.onAccent} /> : null}
      </View>
    </Pressable>
  );
}

export default function PersonalizedExperienceScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { trackingFocus } = useSettings();
  const { step, total } = onboardingProgress('personalized', trackingFocus, 'experience');
  const [experience, setExperience] = useState<LiftingExperience>('beginner');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(2);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    inBackground(
      readPersonalizedSetup().then((saved) => {
        if (cancelled) {
          return;
        }

        if (saved.liftingExperience) {
          setExperience(saved.liftingExperience);
        }

        if (saved.activityLevel) {
          setActivityLevel(saved.activityLevel);
        }
      }),
      'PersonalizedExperienceScreen.readPersonalizedSetup'
    );

    return () => {
      cancelled = true;
    };
  }, []);

  const handleContinue = async () => {
    setIsSaving(true);
    try {
      await mergePersonalizedSetup({ liftingExperience: experience, activityLevel });

      await setCurrentOnboardingStep('/app/onboarding/personalized-experience');
      router.navigate(toHref(routeAfter('personalized', trackingFocus, 'experience')));
    } catch (e) {
      handleError(e, 'personalizedExperience.handleContinue', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const footer = (
    <>
      <Button
        label={t('onboarding.personalizedExperience.continue')}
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
          {t('onboarding.personalizedExperience.title')}
        </Text>
        <Text
          className="mb-8"
          style={{
            color: theme.colors.text.secondary,
            fontSize: theme.typography.fontSize.sm,
          }}
        >
          {t('onboarding.personalizedExperience.subtitle')}
        </Text>

        <View className="mb-8 gap-3">
          <QuestionLabel>{t('onboarding.personalizedExperience.experienceLabel')}</QuestionLabel>

          {EXPERIENCE_OPTIONS.map((option, index) => (
            <ChoiceRow
              key={option.value}
              index={index}
              option={option}
              isSelected={experience === option.value}
              onPress={() => setExperience(option.value)}
            />
          ))}
        </View>

        <View className="gap-3">
          <QuestionLabel>{t('onboarding.personalizedExperience.activityLevelLabel')}</QuestionLabel>

          {ACTIVITY_OPTIONS.map((option, index) => (
            <ChoiceRow
              key={option.value}
              index={index}
              option={option}
              isSelected={activityLevel === option.value}
              onPress={() => setActivityLevel(option.value)}
            />
          ))}
        </View>
      </View>
    </OnboardingScrollScaffold>
  );
}
