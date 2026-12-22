import { Edit, Ruler } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinPressable } from '@/components/skin/SkinBox';
import { FieldError } from '@/components/theme/FieldError';
import { useTheme } from '@/hooks/useTheme';

export type HeightPickerInputProps = {
  totalInches: number;
  onPress: () => void;
  label?: string;
  hideLabel?: boolean;
  unset?: boolean;
  unsetPlaceholder?: string;
  disabled?: boolean;
  className?: string;
  error?: string | null;
  required?: boolean;
};

export function formatImperialHeight(totalInches: number): string {
  const totalRounded = Math.round(totalInches);
  const feet = Math.floor(totalRounded / 12);
  const inches = totalRounded % 12;
  return `${feet} ft ${inches} in`;
}

export function HeightPickerInput({
  totalInches,
  onPress,
  label,
  hideLabel = false,
  unset = false,
  unsetPlaceholder,
  disabled = false,
  className,
  error,
  required = false,
}: HeightPickerInputProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const showUnsetPlaceholder = Boolean(unset && unsetPlaceholder);
  const display = formatImperialHeight(totalInches);

  return (
    <View className={className}>
      {!hideLabel ? (
        <View className="mb-2 ml-1 flex-row items-center">
          <Text className="text-sm font-medium text-text-secondary">
            {label ?? t('editFitnessDetails.height')}
          </Text>
          {required ? <Text className="ml-1 text-sm font-medium text-status-error">*</Text> : null}
        </View>
      ) : null}
      <SkinPressable
        accessibilityRole="button"
        aria-required={required}
        className="rounded-control border border-ink/10 bg-bg-card"
        onPress={onPress}
        disabled={disabled}
      >
        <View
          className="flex-row items-center justify-between px-3"
          style={{ paddingVertical: 11 }}
        >
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <View
              className="h-8 w-8 items-center justify-center rounded-full"
              style={{ backgroundColor: theme.colors.status.indigo20 }}
            >
              <Ruler size={theme.iconSize.sm} color={theme.colors.accent.primary} />
            </View>
            <View className="min-w-0 flex-1">
              {showUnsetPlaceholder ? (
                <Text className="font-medium text-text-tertiary">{unsetPlaceholder}</Text>
              ) : (
                <Text className="font-medium text-text-primary">{display}</Text>
              )}
            </View>
          </View>
          <View className="shrink-0 justify-center pl-2">
            <Edit size={theme.iconSize.xs} color={theme.colors.text.secondary} />
          </View>
        </View>
      </SkinPressable>
      {error ? (
        <View className="mt-1.5">
          <FieldError message={error} />
        </View>
      ) : null}
    </View>
  );
}
