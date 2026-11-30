import { Children, createContext, Fragment, isValidElement, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SectionLabel } from '@/components/theme/SectionLabel';
import { useTheme } from '@/hooks/useTheme';

type ListGroupProps = {
  title?: string;
  footer?: string;
  children: ReactNode;
  testID?: string;
  flush?: boolean;
};

export const ListGroupContext = createContext<{ flush: boolean }>({ flush: false });

export function ListGroup({ title, footer, children, testID, flush = false }: ListGroupProps) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter((child) => isValidElement(child));

  return (
    <View testID={testID}>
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
            <ListGroupContext.Provider value={{ flush }}>{row}</ListGroupContext.Provider>
          </Fragment>
        ))}
      </View>
      {footer ? <Text className="mt-2 px-1 text-xs text-text-tertiary">{footer}</Text> : null}
    </View>
  );
}
