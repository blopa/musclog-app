import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import { useTheme } from '@/hooks/useTheme';

type OnboardingChoiceScaffoldProps = {
  heading: string;
  intro: string;
  choicesLabel: string;
  quickStep: number | null;
  quickTotal: number;
  footer: ReactNode;
  children: ReactNode;
};

export function OnboardingChoiceScaffold({
  heading,
  intro,
  choicesLabel,
  quickStep,
  quickTotal,
  footer,
  children,
}: OnboardingChoiceScaffoldProps) {
  const theme = useTheme();

  return (
    <OnboardingScrollScaffold
      header={
        quickStep != null ? <QuickSetupProgressBar current={quickStep} total={quickTotal} /> : null
      }
      footer={footer}
    >
      <View className="gap-6 px-6 pt-6">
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
            {heading}
          </Text>
          <Text
            style={{
              color: theme.colors.text.secondary,
              fontSize: theme.typography.fontSize.base,
              lineHeight: theme.typography.fontSize.base * 1.45,
            }}
          >
            {intro}
          </Text>
        </View>

        <View className="gap-3" accessibilityRole="radiogroup" accessibilityLabel={choicesLabel}>
          {children}
        </View>
      </View>
    </OnboardingScrollScaffold>
  );
}
