import { useContext, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Snackbar, type SnackbarType } from '@/components/Snackbar';
import { type SnackbarLayer, SnackbarLayerContext } from '@/context/snackbarLayer';
import { useTheme } from '@/hooks/useTheme';
import { useBottomBarHeight } from '@/utils/bottomBarInset';

const SNACKBAR_LAYER_ELEVATION = 1000;

let lastHostId = 0;

export function SnackbarHost({ isRoot = false }: { isRoot?: boolean }) {
  const layer = useContext(SnackbarLayerContext);
  const [id] = useState(() => ++lastHostId);
  const registerHost = layer?.registerHost;

  useEffect(() => registerHost?.(id), [registerHost, id]);

  if (Platform.OS === 'web' || !layer || layer.topHostId !== id || !layer.snackbar) {
    return null;
  }

  return <SnackbarDock layer={layer} snackbar={layer.snackbar} isRoot={isRoot} />;
}

type SnackbarDockProps = {
  layer: SnackbarLayer;
  snackbar: SnackbarType;
  isRoot: boolean;
};

function SnackbarDock({ layer, snackbar, isRoot }: SnackbarDockProps) {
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
      <Snackbar key={snackbar.id} snackbar={snackbar} onDismiss={layer.dismissSnackbar} />
    </View>
  );
}
