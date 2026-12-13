import { ChevronRight } from 'lucide-react-native';
import { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Sticker } from '@/components/skin/Sticker';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

import { GenericCard } from './GenericCard';

type NewWorkoutCardProps = {
  icon?: ReactNode;
  renderIcon?: (color: string) => ReactNode;
  stickerTone?: ToneName;
  stickerTilt?: number;
  title: string;
  subtitle?: string;
  onPress: () => void;
};

export function NewWorkoutCard({
  icon,
  renderIcon,
  stickerTone = 'primary',
  stickerTilt = -2,
  title,
  subtitle,
  onPress,
}: NewWorkoutCardProps) {
  const theme = useTheme();
  const isCramped = useIsCramped();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);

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
        {isCramped ? null : plated ? (
          <Sticker tone={stickerTone} size={theme.size['12']} tilt={stickerTilt}>
            {(ink) => (renderIcon ? renderIcon(ink) : icon)}
          </Sticker>
        ) : (
          <View
            style={{
              width: theme.size['12'],
              height: theme.size['12'],
              borderRadius: theme.borderRadius.full,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.colors.background.ink5,
              borderWidth: theme.borderWidth.thin,
              borderColor: theme.colors.background.ink5,
            }}
          >
            {renderIcon ? renderIcon(theme.colors.text.secondary) : icon}
          </View>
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
          <ChevronRight size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
        )}
      </View>
    </GenericCard>
  );
}
