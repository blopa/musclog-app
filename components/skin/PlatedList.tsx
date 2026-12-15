import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { SurfaceColorProvider } from '@/context/SurfaceColorContext';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import type { ToneName } from '@/utils/skin';

type PlatedListProps = {
  children: ReactNode;
  header?: ReactNode;
  plateTone?: ToneName;
  press?: SharedValue<number>;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

function PlatedDivider() {
  const skin = usePlatedSkin();

  return (
    <View
      style={{
        height: skin.outline.regular,
        backgroundColor: skin.tones.dark.outline,
      }}
    />
  );
}

export function PlatedList({ children, header, plateTone, press, style, testID }: PlatedListProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const rows = Children.toArray(children).filter((child) => isValidElement(child));
  const fill = skin.tones.dark.fill;

  return (
    <SkinSurface
      tone="dark"
      plate="md"
      plateTone={plateTone}
      outline="regular"
      tier="rect"
      radius={theme.borderRadius.card}
      press={press}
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
