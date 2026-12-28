import { Fragment, ReactNode, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { PlatedList } from '@/components/skin/PlatedList';
import { FLAT_SWITCH_WIDTH, PLATED_TRACK_WIDTH, Switch } from '@/components/theme/Switch';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { insetWidth, layoutToggleRow } from '@/utils/fitText';
import { isPlated } from '@/utils/skin';

export type ToggleItem = {
  key: string;
  label: string;
  subtitle?: string;
  icon?: ReactNode;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
};

type TogglableSettingsProps = {
  items: ToggleItem[];
  header?: ReactNode;
};

const DEFAULT_ICON_WIDTH = 40;
const MIN_TEXT_SIZE = 12;

function ToggleRow({ item }: { item: ToggleItem }) {
  const theme = useTheme();
  const cramped = useIsCramped();
  const { width: rowWidth, fontScale, onLayout: onRowLayout } = useMeasuredWidth();
  const [iconWidth, setIconWidth] = useState(DEFAULT_ICON_WIDTH);
  const plated = isPlated(theme.skin);
  const switchWidth = plated ? PLATED_TRACK_WIDTH + theme.skin.plateOffset.sm : FLAT_SWITCH_WIDTH;
  const gap = plated ? theme.spacing.gap.base : theme.spacing.gap.sm;
  const rowPadding = plated ? theme.spacing.padding.lg : theme.spacing.padding.md;

  const { showIcon, stackSwitch, fontSize } = layoutToggleRow(
    item.subtitle ? [item.label, item.subtitle] : [item.label],
    insetWidth(rowWidth, rowPadding),
    {
      fontSize: theme.typography.fontSize.sm,
      minSize: MIN_TEXT_SIZE,
      iconRoom: item.icon ? iconWidth + gap : 0,
      switchRoom: switchWidth + gap,
      dropIcon: cramped,
      fontScale,
    }
  );

  return (
    <Pressable
      disabled={item.disabled}
      onPress={() => !item.disabled && item.onValueChange(!item.value)}
    >
      {({ pressed }) => (
        <View
          onLayout={onRowLayout}
          style={{
            flexDirection: stackSwitch ? 'column' : 'row',
            alignItems: stackSwitch ? 'stretch' : 'center',
            justifyContent: 'space-between',
            gap,
            paddingHorizontal: rowPadding,
            paddingVertical: plated ? theme.spacing.padding.base : rowPadding,
            backgroundColor: pressed ? theme.colors.background.tint : undefined,
            opacity: item.disabled ? 0.4 : 1,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap,
              flexShrink: stackSwitch ? 0 : 1,
              flexGrow: stackSwitch ? 0 : 1,
              minWidth: 0,
            }}
          >
            {showIcon ? (
              <View onLayout={(event) => setIconWidth(event.nativeEvent.layout.width)}>
                {item.icon}
              </View>
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={{
                  fontSize,
                  color: theme.colors.text.primary,
                  fontWeight: plated
                    ? theme.typography.fontWeight.semibold
                    : theme.typography.fontWeight.medium,
                }}
              >
                {item.label}
              </Text>
              {item.subtitle ? (
                <Text
                  style={{
                    fontSize,
                    color: theme.colors.text.secondary,
                    marginTop: plated ? theme.spacing.padding.xs : theme.spacing.padding.xsHalf,
                  }}
                >
                  {item.subtitle}
                </Text>
              ) : null}
            </View>
          </View>
          <View style={{ flexShrink: 0, alignSelf: stackSwitch ? 'flex-end' : undefined }}>
            <Switch
              accessibilityLabel={item.label}
              disabled={item.disabled}
              value={item.value}
              onValueChange={item.onValueChange}
            />
          </View>
        </View>
      )}
    </Pressable>
  );
}

export function ToggleInput(props: TogglableSettingsProps) {
  const theme = useTheme();
  const items: ToggleItem[] = props.items;
  const hasHeader = !!props.header;

  if (isPlated(theme.skin)) {
    return (
      <PlatedList header={props.header} style={{ marginBottom: theme.spacing.padding.base }}>
        {items.map((it) => (
          <ToggleRow key={it.key} item={it} />
        ))}
      </PlatedList>
    );
  }

  return (
    <View
      style={{
        backgroundColor: theme.colors.background.card,
        borderRadius: theme.borderRadius.lg,
        marginBottom: theme.spacing.padding.base,
        padding: hasHeader ? 0 : theme.spacing.padding.sm,
        overflow: 'hidden',
        borderWidth: theme.borderWidth.thin,
        borderColor: theme.colors.border.light,
      }}
    >
      {props.header}
      {items.map((it, idx) => (
        <Fragment key={it.key}>
          <ToggleRow item={it} />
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
