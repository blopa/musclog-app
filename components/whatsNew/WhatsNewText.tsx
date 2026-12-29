import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import { fitLabelFontSize, lineHeightFor } from 'platework/src/utils/fitText';
import type { ComponentProps } from 'react';
import { Text } from 'react-native';

type Props = Omit<ComponentProps<typeof Text>, 'children' | 'style'> & {
  children: string;
  size: number;
  minSize: number;
  lineHeightRatio?: number;
};

export function WhatsNewText({ children, size, minSize, lineHeightRatio, ...props }: Props) {
  const { width, fontScale, onLayout } = useMeasuredWidth();
  const fontSize = fitLabelFontSize(children, width, { maxSize: size, minSize, fontScale });

  return (
    <Text
      {...props}
      onLayout={onLayout}
      style={
        lineHeightRatio === undefined
          ? { fontSize }
          : { fontSize, lineHeight: lineHeightFor(fontSize, lineHeightRatio) }
      }
    >
      {children}
    </Text>
  );
}
