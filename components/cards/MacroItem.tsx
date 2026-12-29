import type { LucideIcon } from 'lucide-react-native';
import { PlatedFact } from 'platework/src/skin/PlatedFact';
import { isPlated, type ToneName } from 'platework/src/theme/skin';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, useWindowDimensions, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useTheme } from '@/hooks/useTheme';

export const MacroRow = ({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) => {
  const theme = useTheme();
  const spacing = isPlated(theme.skin) ? 'mt-1 gap-1' : 'gap-x-3 gap-y-0.5';

  return (
    <View className={`flex-row flex-wrap items-center ${spacing} ${className}`}>{children}</View>
  );
};

export const MacroLine = ({
  icon: Icon,
  tone,
  text,
  style,
}: {
  icon: LucideIcon;
  tone: ToneName;
  text: string;
  style?: object;
}) => {
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return <PlatedFact icon={Icon} tone={tone} value={text.trim()} textStyle={style} />;
  }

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
  tone,
  value,
  label,
  unit,
  shortLabel,
  valueMode = 'decimal1',
}: {
  icon: LucideIcon;
  tone: ToneName;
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
      tone={tone}
      style={intake.blur}
      text={t('food.macroValueFormat', {
        value: intake.mask(displayValue),
        unit: unit || '',
        label: displayLabel || '',
      })}
    />
  );
};
