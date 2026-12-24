import { LucideIcon, RefreshCw } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox, SkinPressable, useSkinInk } from '@/components/skin/SkinBox';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';

type ErrorStateCardProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  buttonLabel?: string;
  onButtonPress?: () => void;
};

export function ErrorStateCard({
  icon: Icon,
  title,
  description,
  buttonLabel,
  onButtonPress,
}: ErrorStateCardProps) {
  const theme = useTheme();
  const errorInk = useSkinInk('error');
  const { t } = useTranslation();
  const defaultButtonLabel = buttonLabel || t('common.tryAgain');
  return (
    <SkinBox
      tone="error"
      className="flex-col items-center gap-4 rounded-card border-2 border-dashed border-status-error/20 bg-tint-error p-6"
    >
      <View
        className="h-12 w-12 items-center justify-center rounded-full"
        style={{
          backgroundColor: errorInk ? addOpacityToHex(errorInk, 0.1) : theme.colors.status.error10,
        }}
      >
        <Icon size={theme.iconSize.xl} color={errorInk ?? theme.colors.status.error} />
      </View>

      <View className="items-center">
        <Text className="mb-1 text-center font-bold text-text-primary">{title}</Text>
        <Text className="text-center text-sm text-text-secondary">{description}</Text>
      </View>

      {onButtonPress ? (
        <SkinPressable
          className="mt-2 flex-row items-center gap-2 rounded-control border border-accent-primary px-6 py-2 active:scale-95"
          onPress={onButtonPress}
        >
          <RefreshCw size={theme.iconSize.sm} color={theme.colors.accent.primary} />
          <Text className="text-sm font-semibold text-accent-primary">{defaultButtonLabel}</Text>
        </SkinPressable>
      ) : null}
    </SkinBox>
  );
}
