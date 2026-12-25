import type { LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, useWindowDimensions, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useTheme } from '@/hooks/useTheme';

export const MacroLine = ({
  icon: Icon,
  text,
  style,
}: {
  icon: LucideIcon;
  text: string;
  style?: object;
}) => {
  const theme = useTheme();

  return (
    <View className="flex-row items-center gap-1">
      <Icon size={12} color={theme.colors.text.secondary} />
      <Text className="text-xs tabular-nums text-text-secondary" style={style}>
        {text}
      </Text>
    </View>
  );
};

export const MacroItem = ({
  icon,
  value,
  label,
  unit,
  shortLabel,
  valueMode = 'decimal1',
}: {
  icon: LucideIcon;
  value: number;
  label?: string;
  unit?: string;
  shortLabel?: string;
  valueMode?: 'integer' | 'decimal1';
}) => {
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const { formatInteger, formatRoundedDecimal } = useFormatAppNumber();
  const intake = useIntakeMask();

  const isNarrow = windowWidth < 380;
  const displayLabel = isNarrow && shortLabel ? shortLabel : label;
  const displayValue =
    valueMode === 'integer'
      ? formatInteger(Math.round(value), { useGrouping: false })
      : formatRoundedDecimal(value, 1);

  return (
    <MacroLine
      icon={icon}
      style={intake.blur}
      text={t('food.macroValueFormat', {
        value: intake.mask(displayValue),
        unit: unit || '',
        label: displayLabel || '',
      })}
    />
  );
};
