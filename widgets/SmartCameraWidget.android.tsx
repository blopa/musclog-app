import { Button, Column, Image, Text } from '@expo/ui/jetpack-compose';
import { fillMaxSize, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { type CameraWidgetSnapshot, INITIAL_CAMERA_SNAPSHOT } from './widgetSnapshot';

// The artwork needs white behind it, not a second tile. The launcher owns the outer shape.
// Keep the root Button as the native provider's deep-link target.
function SmartCameraWidget(props: CameraWidgetSnapshot) {
  'widget';
  const { palette } = props;

  return (
    <Button
      colors={{
        containerColor: props.imageUri ? '#FFFFFF' : palette.background,
        contentColor: palette.text,
      }}
      modifiers={[fillMaxSize()]}
    >
      <Column verticalArrangement="center" horizontalAlignment="center" modifiers={[fillMaxSize()]}>
        {props.imageUri ? (
          <Image
            source={{ uri: props.imageUri }}
            contentDescription={props.label}
            modifiers={[size(64, 64)]}
          />
        ) : (
          <Text style={{ fontSize: 12, fontWeight: 'bold' }} color={palette.accent}>
            {props.label}
          </Text>
        )}
      </Column>
    </Button>
  );
}

export default createWidget('SmartCamera', SmartCameraWidget, INITIAL_CAMERA_SNAPSHOT);
