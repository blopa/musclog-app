import { Box, Button, Column, Image, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  paddingAll,
  size,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { type CameraWidgetSnapshot, INITIAL_CAMERA_SNAPSHOT } from './widgetSnapshot';

// Keep the artwork on white for contrast, including inside the Retro yellow tile. The root must stay a Button: it is the interaction
// target the native provider turns into the deep link.
function SmartCameraWidget(props: CameraWidgetSnapshot) {
  'widget';
  const { palette } = props;
  const { retro } = palette;
  const faceModifiers = [fillMaxSize(), ...(retro ? [background(retro.cameraFill)] : [])];
  const body = (
    <Column verticalArrangement="center" horizontalAlignment="center" modifiers={faceModifiers}>
      {props.imageUri ? (
        <Box
          contentAlignment="center"
          modifiers={[
            size(retro ? 54 : 64, retro ? 54 : 64),
            cornerRadius(retro ? 0 : 18),
            background('#FFFFFF'),
          ]}
        >
          <Image
            source={{ uri: props.imageUri }}
            contentDescription={props.label}
            modifiers={[size(retro ? 46 : 54, retro ? 46 : 54)]}
          />
        </Box>
      ) : (
        <Text
          style={{ fontSize: 12, fontWeight: 'bold' }}
          color={retro?.cameraInk ?? palette.accent}
        >
          {props.label}
        </Text>
      )}
    </Column>
  );

  return (
    <Button
      colors={{ containerColor: retro?.plate ?? palette.background, contentColor: palette.text }}
      modifiers={[fillMaxSize(), cornerRadius(retro ? 0 : 24)]}
      contentPadding={retro ? { end: retro.offset, bottom: retro.offset } : undefined}
    >
      {retro ? (
        <Box modifiers={[fillMaxSize(), background(retro.outline), paddingAll(retro.outlineWidth)]}>
          {body}
        </Box>
      ) : (
        body
      )}
    </Button>
  );
}

export default createWidget('SmartCamera', SmartCameraWidget, INITIAL_CAMERA_SNAPSHOT);
