import { Box, Button, Column, Image, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { INITIAL_LOG_FOOD_SNAPSHOT, type LogFoodWidgetSnapshot } from './widgetSnapshot';

// The same tile as the camera widget, with text for its mark. A plated skin borrows the camera's
// plate and face layers; the root stays a Button because it is the deep link's interaction target.
function LogFoodWidget(
  props: LogFoodWidgetSnapshot,
  environment?: WidgetEnvironment & { widgetWidthDp?: number }
) {
  'widget';
  const { palette, layers } = props;
  const face = palette.camera ?? { fill: palette.accent, ink: palette.background };
  const availableWidth = environment?.widgetWidthDp;
  const side = availableWidth ? Math.max(56, Math.min(68, Math.floor(availableWidth) - 4)) : 64;
  const plated = face.plate && face.outline && layers;
  const ink = plated ? '#ffffff' : face.ink;

  const lettering = (
    <Column verticalArrangement="center" horizontalAlignment="center">
      <Text style={{ fontSize: 24, fontWeight: 'bold' }} color={ink} maxLines={1}>
        +
      </Text>
      <Text
        style={{ fontSize: 10, fontWeight: 'bold', textAlign: 'center' }}
        color={ink}
        maxLines={2}
      >
        {props.label}
      </Text>
    </Column>
  );

  const tile = plated ? (
    <Box contentAlignment="center" modifiers={[size(side, side)]}>
      <Image
        source={{ uri: layers.plateEdge }}
        tint={face.outline}
        modifiers={[size(side, side)]}
      />
      <Image source={{ uri: layers.plate }} tint={face.plate} modifiers={[size(side, side)]} />
      <Image source={{ uri: layers.edge }} tint={face.outline} modifiers={[size(side, side)]} />
      <Image source={{ uri: layers.face }} tint={face.fill} modifiers={[size(side, side)]} />
      {lettering}
    </Box>
  ) : (
    <Box
      contentAlignment="center"
      modifiers={[size(side, side), background(face.fill), cornerRadius(18)]}
    >
      {lettering}
    </Box>
  );

  return (
    <Button colors={{ containerColor: '#00000000', contentColor: ink }} modifiers={[fillMaxSize()]}>
      {tile}
    </Button>
  );
}

export default createWidget('LogFood', LogFoodWidget, INITIAL_LOG_FOOD_SNAPSHOT);
