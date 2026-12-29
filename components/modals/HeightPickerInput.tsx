import classNames from 'classnames';
import { Pencil } from 'lucide-react-native';
import { FieldError } from 'platework/src/components/FieldError';
import { FieldSurface } from 'platework/src/skin/FieldSurface';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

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

  const plated = isPlated(theme.skin);
  const content = (
    <>
      <View className="min-w-0 flex-1">
        {showUnsetPlaceholder ? (
          <Text className="text-text-tertiary">{unsetPlaceholder}</Text>
        ) : (
          <Text className="text-text-primary">{display}</Text>
        )}
      </View>
      <View className="shrink-0 pl-2">
        <Pencil size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
      </View>
    </>
  );

  return (
    <View className={classNames('flex-col gap-1.5', className)}>
      {!hideLabel ? (
        <View className="flex-row items-center">
          <Text className="text-sm font-medium text-text-secondary">
            {label ?? t('editFitnessDetails.height')}
          </Text>
          {required ? <Text className="ml-1 text-sm font-medium text-status-error">*</Text> : null}
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        aria-required={required}
        onPress={onPress}
        disabled={disabled}
        className="active:opacity-70"
      >
        {plated ? (
          <FieldSurface
            invalid={Boolean(error)}
            faceClassName="h-12 w-full flex-row items-center px-4"
          >
            {content}
          </FieldSurface>
        ) : (
          <SkinBox
            className={classNames(
              'h-12 w-full flex-row items-center rounded-control border bg-bg-card px-4',
              error ? 'border-status-error' : 'border-ink/10'
            )}
          >
            {content}
          </SkinBox>
        )}
      </Pressable>
      <FieldError message={error} />
    </View>
  );
}
