import { ListGroupContext, type ListGroupProps } from 'platework/src/components/ListGroup';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Children, Fragment, isValidElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';

export function FlatListGroup({
  title,
  footer,
  children,
  testID,
  flush = false,
  className,
  style,
}: ListGroupProps) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter((child) => isValidElement(child));

  return (
    <View testID={testID} className={className} style={style}>
      {title ? <SectionLabel className="mb-2 px-1">{title}</SectionLabel> : null}
      <View
        className={
          flush ? undefined : 'overflow-hidden rounded-card border border-border-light bg-bg-tint'
        }
      >
        {rows.map((row, index) => (
          <Fragment key={isValidElement(row) && row.key != null ? row.key : index}>
            {index > 0 ? (
              <View
                style={{
                  height: StyleSheet.hairlineWidth,
                  backgroundColor: theme.colors.background.ink10,
                  marginLeft: flush ? theme.spacing.padding.xl : theme.spacing.padding.base,
                }}
              />
            ) : null}
            <ListGroupContext.Provider value={{ flush, index }}>{row}</ListGroupContext.Provider>
          </Fragment>
        ))}
      </View>
      {footer ? <Text className="mt-2 px-1 text-xs text-text-tertiary">{footer}</Text> : null}
    </View>
  );
}
