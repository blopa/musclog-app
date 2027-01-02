import { CheckCircle, Sparkles } from 'lucide-react-native';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { useTheme } from '@/hooks/useTheme';

type AiContextSheetProps = {
  visible: boolean;
  onClose: () => void;
  onApply: () => void;
  title: string;
  applyLabel?: string;
  applyDisabled?: boolean;
  children: ReactNode;
};

export function AiContextSheet({
  visible,
  onClose,
  onApply,
  title,
  applyLabel,
  applyDisabled = false,
  children,
}: AiContextSheetProps) {
  const theme = useTheme();
  const ripple = usePressRipple();
  const primaryInk = useSkinInk('primary', theme.colors.text.onAccent);
  const { t } = useTranslation();

  const handleApply = () => {
    onApply();
    onClose();
  };

  return (
    <BottomPopUp
      visible={visible}
      onClose={onClose}
      title={title}
      maxHeight="85%"
      headerIcon={
        <View className="h-10 w-10 items-center justify-center rounded-control bg-accent-primary">
          <Sparkles size={theme.iconSize.xl} color={theme.colors.text.onAccent} />
        </View>
      }
    >
      <View className="pt-2" style={{ gap: theme.spacing.gap.xl }}>
        {children}

        <View className="flex-row flex-wrap gap-3">
          <SkinPressable
            accessibilityRole="button"
            onPress={onClose}
            className="grow basis-[110px] overflow-hidden rounded-control border px-4 py-4 active:opacity-70"
            {...ripple}
            style={{
              backgroundColor: theme.colors.background.neutralWashStrong,
              borderColor: theme.colors.background.ink5,
            }}
          >
            <Text className="text-center text-sm font-semibold text-text-primary">
              {t('food.aiNutritionContext.cancel')}
            </Text>
          </SkinPressable>
          <SkinPressable
            tone="primary"
            onPress={handleApply}
            disabled={applyDisabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: applyDisabled }}
            className={`grow-[2] basis-[150px] overflow-hidden rounded-control px-4 py-4 active:scale-[0.98] ${
              applyDisabled ? 'opacity-50' : ''
            }`}
            {...ripple}
            style={{ backgroundColor: theme.colors.accent.primary }}
          >
            <View className="flex-row items-center justify-center gap-2">
              <Text
                className="min-w-0 shrink text-center text-sm font-semibold"
                style={{ color: primaryInk }}
              >
                {applyLabel ?? t('food.aiNutritionContext.applyContext')}
              </Text>
              <View className="shrink-0">
                <CheckCircle size={theme.iconSize.md} color={primaryInk} />
              </View>
            </View>
          </SkinPressable>
        </View>
      </View>
    </BottomPopUp>
  );
}
