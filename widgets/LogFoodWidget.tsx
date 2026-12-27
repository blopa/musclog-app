import { Image, Link, Text, VStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  multilineTextAlignment,
  padding,
  shadow,
  shapes,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';

import { INITIAL_LOG_FOOD_SNAPSHOT, type LogFoodWidgetSnapshot } from './widgetSnapshot';

// The same tile as the camera widget: a flat theme fills the widget, a plated skin draws its own
// outlined face and offset plate on the theme's background.
function LogFoodWidget(props: LogFoodWidgetSnapshot) {
  'widget';
  const { palette } = props;
  const face = palette.camera ?? { fill: palette.accent, ink: palette.background };
  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity });
  const ink = face.plate ? '#ffffff' : face.ink;
  const lettering =
    face.plate && face.outline
      ? [
          shadow({ color: face.outline, radius: 0, x: 1, y: 1 }),
          shadow({ color: face.outline, radius: 0, x: 2, y: 2 }),
        ]
      : [];

  return (
    <Link
      destination={props.url}
      modifiers={[
        fill,
        containerBackground(face.plate ? palette.background : face.fill, 'widget'),
        widgetURL(props.url),
        accessibilityLabel(props.label),
      ]}
    >
      <VStack
        spacing={6}
        modifiers={[
          fill,
          ...(face.plate && face.outline
            ? [
                background(face.fill, shapes.roundedRectangle({ cornerRadius: 17 })),
                padding({ all: 3 }),
                background(face.outline, shapes.roundedRectangle({ cornerRadius: 20 })),
                shadow({ color: face.plate, radius: 0, x: 6, y: 6 }),
                padding({ trailing: 6, bottom: 6 }),
              ]
            : []),
        ]}
      >
        <Image systemName="plus.circle" size={52} color={ink} modifiers={lettering} />
        <Text
          modifiers={[
            font({ size: 15, weight: 'bold' }),
            foregroundStyle(ink),
            multilineTextAlignment('center'),
            ...lettering,
          ]}
        >
          {props.label}
        </Text>
      </VStack>
    </Link>
  );
}

export default createWidget('LogFood', LogFoodWidget, INITIAL_LOG_FOOD_SNAPSHOT);
