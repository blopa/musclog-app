import { ChevronRight } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { GenericCard } from 'platework/src/components/GenericCard';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { Sticker } from 'platework/src/skin/Sticker';
import { type ToneName } from 'platework/src/theme/skin';
import { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type NewWorkoutCardProps = {
  icon: ReactNode | ((color: string) => ReactNode);
  flatIconColor?: string;
  stickerTone?: ToneName;
  stickerTilt?: number;
  title: string;
  subtitle?: string;
  onPress: () => void;
};

export function NewWorkoutCard({
  icon,
  flatIconColor,
  stickerTone = 'primary',
  stickerTilt = -2,
  title,
  subtitle,
  onPress,
}: NewWorkoutCardProps) {
  const theme = useTheme();
  const isCramped = useIsCramped();
  const displayFont = useDisplayFont();

  return (
    <GenericCard onPress={onPress} isPressable={true} variant="flat">
      <View
        style={{
          padding: theme.spacing.padding.lg,
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.gap.base,
        }}
      >
        {isCramped ? null : (
          <Sticker
            tone={stickerTone}
            size={theme.size['12']}
            tilt={stickerTilt}
            flatStyle={{
              width: theme.size['12'],
              height: theme.size['12'],
              borderRadius: theme.borderRadius.lg,
              backgroundColor: theme.colors.background.tint,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: theme.borderWidth.thin,
              borderColor: theme.colors.background.ink5,
            }}
            flatInk={flatIconColor ?? theme.colors.text.secondary}
          >
            {(ink) => (typeof icon === 'function' ? icon(ink) : icon)}
          </Sticker>
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={[
              {
                fontSize: theme.typography.fontSize.lg,
                fontWeight: theme.typography.fontWeight.bold,
                color: theme.colors.text.primary,
              },
              displayFont,
            ]}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={{
                fontSize: theme.typography.fontSize.xs,
                color: theme.colors.text.secondary,
                marginTop: theme.spacing.margin['2'],
              }}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {isCramped ? null : (
          <ChevronIndicator
            icon={ChevronRight}
            size={theme.iconSize.lg}
            color={theme.colors.text.tertiary}
          />
        )}
      </View>
    </GenericCard>
  );
}
