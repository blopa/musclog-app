import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { SurfaceColorProvider } from '@/context/SurfaceColorContext';
import { useTheme } from '@/hooks/useTheme';

type PlatedListProps = {
  children: ReactNode;
  header?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

function PlatedDivider() {
  const { skin } = useTheme();

  return (
    <View
      style={{
        height: skin.outline.regular,
        backgroundColor: skin.tones?.dark.outline ?? skin.outlineColor,
      }}
    />
  );
}

export function PlatedList({ children, header, style, testID }: PlatedListProps) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter((child) => isValidElement(child));
  const fill = theme.skin.tones?.dark.fill ?? theme.colors.background.card;

  return (
    <SkinSurface
      tone="dark"
      plate="md"
      outline="regular"
      tier="rect"
      radius={theme.borderRadius.card}
      style={style}
      faceStyle={{ overflow: 'hidden' }}
      testID={testID}
    >
      <SurfaceColorProvider color={fill}>
        {header}
        {header && rows.length > 0 ? <PlatedDivider /> : null}
        {rows.map((row, index) => (
          <Fragment key={isValidElement(row) && row.key != null ? row.key : index}>
            {index > 0 ? <PlatedDivider /> : null}
            {row}
          </Fragment>
        ))}
      </SurfaceColorProvider>
    </SkinSurface>
  );
}
