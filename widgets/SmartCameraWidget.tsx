import { Image, Link } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  aspectRatio,
  background,
  border,
  containerBackground,
  frame,
  padding,
  resizable,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';

import { type CameraWidgetSnapshot, INITIAL_CAMERA_SNAPSHOT } from './widgetSnapshot';

// A shortcut, not a dashboard: like an app icon, the tile is the artwork and nothing else (the
// system already prints the app's name under it). The artwork stays on white for contrast,
// framed by a yellow tile in Retro. Without artwork the tile shows a camera symbol.
function SmartCameraWidget(props: CameraWidgetSnapshot) {
  'widget';
  const hasArtwork = props.imageUri !== '';
  const { palette } = props;
  const { retro } = palette;
  const flatBackground = hasArtwork ? '#FFFFFF' : palette.accent;
  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity });

  return (
    <Link
      destination={props.url}
      modifiers={[
        ...(retro
          ? [
              fill,
              background(retro.cameraFill),
              border({ content: retro.outline, width: retro.outlineWidth }),
              padding({ trailing: retro.offset, bottom: retro.offset }),
              background(retro.plate),
            ]
          : []),
        containerBackground(retro ? palette.background : flatBackground, 'widget'),
        widgetURL(props.url),
        accessibilityLabel(props.label),
      ]}
    >
      {hasArtwork ? (
        <Image
          uiImage={props.imageUri}
          modifiers={[
            resizable(),
            aspectRatio({ contentMode: 'fit' }),
            ...(retro ? [frame({ width: 76, height: 76 }), background('#FFFFFF')] : [fill]),
          ]}
        />
      ) : (
        <Image
          systemName="barcode.viewfinder"
          size={64}
          color={retro?.cameraInk ?? '#FFFFFF'}
          modifiers={retro ? [] : [fill]}
        />
      )}
    </Link>
  );
}

export default createWidget('SmartCamera', SmartCameraWidget, INITIAL_CAMERA_SNAPSHOT);
