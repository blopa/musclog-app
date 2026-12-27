import { Box, Button, Column, Image, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { type CameraWidgetSnapshot, INITIAL_CAMERA_SNAPSHOT } from './widgetSnapshot';

// An icon-sized tile, so it sits with the app icons around it. Glance has no custom shapes, borders
// or text shadows, so a plated skin's cut corners, edges and lettering are tinted images stacked on
// top of each other. The root stays a Button because it is the interaction target behind the deep link.
function SmartCameraWidget(
  props: CameraWidgetSnapshot,
  environment?: WidgetEnvironment & { widgetWidthDp?: number }
) {
  'widget';
  const { palette, layers } = props;
  const face = palette.camera ?? { fill: palette.accent, ink: palette.background };
  const availableWidth = environment?.widgetWidthDp;
  const side = availableWidth ? Math.max(56, Math.min(68, Math.floor(availableWidth) - 4)) : 64;
  const glyph = Math.round(side / 2);

  const tile =
    face.plate && face.outline && layers ? (
      <Box modifiers={[size(side, side)]}>
        <Image
          source={{ uri: layers.plateEdge }}
          tint={face.outline}
          modifiers={[size(side, side)]}
        />
        <Image source={{ uri: layers.plate }} tint={face.plate} modifiers={[size(side, side)]} />
        <Image source={{ uri: layers.edge }} tint={face.outline} modifiers={[size(side, side)]} />
        <Image source={{ uri: layers.face }} tint={face.fill} modifiers={[size(side, side)]} />
        <Image
          source={{ uri: layers.markShadow }}
          tint={face.plate}
          modifiers={[size(side, side)]}
        />
        <Image
          source={{ uri: layers.markEdge }}
          tint={face.outline}
          modifiers={[size(side, side)]}
        />
        <Image
          source={{ uri: layers.mark }}
          tint="#ffffff"
          contentDescription={props.label}
          modifiers={[size(side, side)]}
        />
      </Box>
    ) : (
      <Box
        contentAlignment="center"
        modifiers={[size(side, side), background(face.fill), cornerRadius(18)]}
      >
        <Column verticalArrangement="center" horizontalAlignment="center">
          {props.imageUri ? (
            <Image
              source={{ uri: props.imageUri }}
              tint={face.ink}
              contentDescription={props.label}
              modifiers={[size(glyph, glyph)]}
            />
          ) : null}
          <Text style={{ fontSize: 11, fontWeight: 'bold' }} color={face.ink} maxLines={1}>
            Musclog
          </Text>
        </Column>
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
