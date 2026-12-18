import { Image, Link } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  aspectRatio,
  containerBackground,
  frame,
  resizable,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';

import { type CameraWidgetSnapshot, INITIAL_CAMERA_SNAPSHOT } from './widgetSnapshot';

// Use one WidgetKit background instead of placing a second tile around the artwork.
function SmartCameraWidget(props: CameraWidgetSnapshot) {
  'widget';
  const hasArtwork = props.imageUri !== '';
  const { palette } = props;
  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity });

  return (
    <Link
      destination={props.url}
      modifiers={[
        fill,
        containerBackground(hasArtwork ? '#FFFFFF' : palette.background, 'widget'),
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
            frame({ width: 104, height: 104 }),
          ]}
        />
      ) : (
        <Image systemName="barcode.viewfinder" size={64} color={palette.accent} />
      )}
    </Link>
  );
}

export default createWidget('SmartCamera', SmartCameraWidget, INITIAL_CAMERA_SNAPSHOT);
