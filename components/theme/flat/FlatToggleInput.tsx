import { FLAT_SWITCH_WIDTH } from 'platework/src/components/Switch';
import {
  type ToggleInputProps,
  ToggleRow,
  type ToggleRowMetrics,
} from 'platework/src/components/ToggleInput';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Fragment } from 'react';
import { View } from 'react-native';

export function FlatToggleInput({ items, header, style }: ToggleInputProps) {
  const theme = useTheme();
  const hasHeader = !!header;
  const flatMetrics: ToggleRowMetrics = {
    switchWidth: FLAT_SWITCH_WIDTH,
    gap: theme.spacing.gap.sm,
    rowPadding: theme.spacing.padding.md,
    paddingVertical: theme.spacing.padding.md,
    labelFontWeight: theme.typography.fontWeight.medium,
    subtitleMarginTop: theme.spacing.padding.xsHalf,
  };
  const containerStyle = {
    backgroundColor: theme.colors.background.card,
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing.padding.base,
    padding: hasHeader ? 0 : theme.spacing.padding.sm,
    overflow: 'hidden' as const,
    borderWidth: theme.borderWidth.thin,
    borderColor: theme.colors.border.light,
  };

  return (
    <View style={style ? [containerStyle, style] : containerStyle}>
      {header}
      {items.map((it, idx) => (
        <Fragment key={it.key}>
          <ToggleRow item={it} metrics={flatMetrics} />
          {idx < items.length - 1 ? (
            <View
              style={{
                height: theme.borderWidth.thin,
                backgroundColor: theme.colors.border.light,
                marginHorizontal: theme.spacing.padding.sm,
              }}
            />
          ) : null}
        </Fragment>
      ))}
    </View>
  );
}
