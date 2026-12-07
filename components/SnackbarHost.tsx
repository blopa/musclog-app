import { useContext, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Snackbar } from '@/components/Snackbar';
import { type SnackbarLayer, SnackbarLayerContext } from '@/context/snackbarLayer';
import { useTheme } from '@/hooks/useTheme';
import { useBottomBarHeight } from '@/utils/bottomBarInset';

const SNACKBAR_LAYER_ELEVATION = 1000;

let lastHostId = 0;

export function SnackbarHost() {
  const layer = useContext(SnackbarLayerContext);
  const [id] = useState(() => ++lastHostId);
  const registerHost = layer?.registerHost;

  useEffect(() => registerHost?.(id), [registerHost, id]);

  if (Platform.OS === 'web' || !layer || layer.topHostId !== id || layer.snackbars.length === 0) {
    return null;
  }

  return <SnackbarStack layer={layer} isRoot={layer.rootHostId === id} />;
}

function SnackbarStack({ layer, isRoot }: { layer: SnackbarLayer; isRoot: boolean }) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const bottomBar = useBottomBarHeight();
  const paddingBottom =
    isRoot && bottomBar > 0 ? bottomBar : Math.max(insets.bottom, theme.spacing.padding.base);

  return (
    <View
      onStartShouldSetResponderCapture={layer.onSnackbarTouchStart}
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingBottom,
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
