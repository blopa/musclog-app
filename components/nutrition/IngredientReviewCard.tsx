import { Utensils } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { IconBadge } from '@/components/theme/IconBadge';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, listCardTone } from '@/utils/skin';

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
        tone={listCardTone(0)}
        plateTone={listCardTone(0)}
        leading={
          <IconBadge
            icon={Utensils}
            tone="paper"
            color={theme.colors.accent.primary}
            backgroundColor={theme.colors.accent.primary10}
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
