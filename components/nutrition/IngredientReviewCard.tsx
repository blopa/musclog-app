import { Utensils } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { IconBadge } from 'platework/src/components/IconBadge';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { isPlated, listCardTones } from 'platework/src/theme/skin';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type IngredientReviewCardProps = {
  title?: string;
  subtitle?: string;
  trailing?: ReactNode;
  children: ReactNode;
};

export function IngredientReviewCard({
  title,
  subtitle,
  trailing,
  children,
}: IngredientReviewCardProps) {
  const theme = useTheme();
  const body = <View className="px-3 py-1">{children}</View>;

  if (title && isPlated(theme.skin)) {
    return (
      <PlatedBandCard
        title={title}
        subtitle={subtitle}
        trailing={trailing}
        {...listCardTones(0)}
        leading={
          <IconBadge
            icon={Utensils}
            tone="paper"
            color={theme.colors.accent.primary}
            backgroundColor={theme.colors.tint.primary10}
            radius={theme.borderRadius.control}
          />
        }
      >
        {body}
      </PlatedBandCard>
    );
  }

  return (
    <View className="gap-2">
      {title ? (
        <View className="flex-row flex-wrap items-center gap-x-3">
          <View className="min-w-0 grow basis-[160px]">
            <SectionLabel>{title}</SectionLabel>
            {subtitle ? <Text className="text-xs text-text-secondary">{subtitle}</Text> : null}
          </View>
          {trailing ? <View className="ml-auto shrink-0">{trailing}</View> : null}
        </View>
      ) : null}
      <GenericCard variant="flat">{body}</GenericCard>
    </View>
  );
}
