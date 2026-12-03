import { useContext, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Snackbar } from '@/components/Snackbar';
import { type SnackbarLayer, SnackbarLayerContext } from '@/context/snackbarLayer';
import { useTheme } from '@/hooks/useTheme';

const SNACKBAR_LAYER_ELEVATION = 1000;

let lastHostId = 0;

export function SnackbarHost() {
  const layer = useContext(SnackbarLayerContext);
  const [id] = useState(() => ++lastHostId);
  const registerHost = layer?.registerHost;

  // eslint-disable-next-line react-you-might-not-need-an-effect/no-pass-live-state-to-parent -- subscribes this host to the layer and returns the unregister cleanup; it is a registration, not state handed up to the parent
  useEffect(() => registerHost?.(id), [registerHost, id]);

  if (Platform.OS === 'web' || !layer || layer.topHostId !== id || layer.snackbars.length === 0) {
    return null;
  }

  return <SnackbarStack layer={layer} />;
}

function SnackbarStack({ layer }: { layer: SnackbarLayer }) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <View
      onStartShouldSetResponderCapture={layer.onSnackbarTouchStart}
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingBottom: Math.max(insets.bottom, theme.spacing.padding.base),
        zIndex: SNACKBAR_LAYER_ELEVATION,
        elevation: SNACKBAR_LAYER_ELEVATION,
        pointerEvents: 'box-none',
      }}
    >
      {layer.snackbars.map((snackbar) => (
        <Snackbar key={snackbar.id} snackbar={snackbar} onDismiss={layer.dismissSnackbar} />
      ))}
    </View>
  );
}
