import { Box, Button, Column, Image, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  padding,
  paddingAll,
  size,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { type CameraWidgetSnapshot, INITIAL_CAMERA_SNAPSHOT } from './widgetSnapshot';

// An icon-sized tile, so it sits with the app icons around it. Glance has no borders or shadows:
// a plated skin's outline and offset plate are stacked boxes. The root stays a Button because it
// is the interaction target behind the deep link.
function SmartCameraWidget(
  props: CameraWidgetSnapshot,
  environment?: WidgetEnvironment & { widgetWidthDp?: number }
) {
  'widget';
  const { palette } = props;
  const face = palette.camera ?? { fill: palette.accent, ink: palette.background };
  const availableWidth = environment?.widgetWidthDp;
  const side = availableWidth ? Math.max(56, Math.min(68, Math.floor(availableWidth) - 4)) : 64;
  const glyph = Math.round(side / 2);
  const offset = 4;

  const mark = (
    <Column verticalArrangement="center" horizontalAlignment="center">
      {props.imageUri ? (
        <Image
          source={{ uri: props.imageUri }}
          tint={face.ink}
          contentDescription={props.label}
          modifiers={[size(glyph, glyph)]}
        />
      ) : null}
      <Text
        style={{ fontSize: 11, fontWeight: 'bold', fontStyle: face.plate ? 'italic' : 'normal' }}
        color={face.ink}
        maxLines={1}
      >
        Musclog
      </Text>
    </Column>
  );

  const tile =
    face.plate && face.outline ? (
      <Box modifiers={[size(side, side)]}>
        <Box modifiers={[fillMaxSize(), padding(offset, offset, 0, 0)]}>
          <Box modifiers={[fillMaxSize(), background(face.plate), cornerRadius(16)]} />
        </Box>
        <Box modifiers={[fillMaxSize(), padding(0, 0, offset, offset)]}>
          <Box
            modifiers={[fillMaxSize(), background(face.outline), cornerRadius(16), paddingAll(2)]}
          >
            <Box
              contentAlignment="center"
              modifiers={[fillMaxSize(), background(face.fill), cornerRadius(14)]}
            >
              {mark}
            </Box>
          </Box>
        </Box>
      </Box>
    ) : (
      <Box
        contentAlignment="center"
        modifiers={[size(side, side), background(face.fill), cornerRadius(18)]}
      >
        {mark}
      </Box>
    );

  return (
    <Button
      colors={{ containerColor: '#00000000', contentColor: face.ink }}
      modifiers={[fillMaxSize()]}
    >
      {tile}
    </Button>
  );
}

export default createWidget('SmartCamera', SmartCameraWidget, INITIAL_CAMERA_SNAPSHOT);
