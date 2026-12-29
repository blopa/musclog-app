import { Snackbar, type SnackbarMessage } from 'platework/src/components/Snackbar';
import { useContext, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type SnackbarLayer, SnackbarLayerContext } from '@/context/snackbarLayer';
import { useTheme } from '@/hooks/useTheme';
import { useBottomBarHeight } from '@/utils/bottomBarInset';
import { SNACKBAR_DOCK_TEST_ID } from '@/utils/snackbarLayer';
import { useWebBottomDockLayerStyle } from '@/utils/webPhoneFrame';

const SNACKBAR_LAYER_ELEVATION = 1000;

let lastHostId = 0;

export function SnackbarHost({ isRoot = false }: { isRoot?: boolean }) {
  const layer = useContext(SnackbarLayerContext);
  const [id] = useState(() => ++lastHostId);
  const registerHost = layer?.registerHost;

  useEffect(() => registerHost?.(id, isRoot), [registerHost, id, isRoot]);

  if (!layer || layer.topHostId !== id || !layer.snackbar) {
    return null;
  }

  if (Platform.OS === 'web') {
    return isRoot ? null : <WebSnackbarDock snackbar={layer.snackbar} layer={layer} />;
  }

  return <SnackbarDock layer={layer} snackbar={layer.snackbar} isRoot={isRoot} />;
}

function WebSnackbarDock({ layer, snackbar }: { layer: SnackbarLayer; snackbar: SnackbarMessage }) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const dockStyle = useWebBottomDockLayerStyle();
  const paddingBottom = Math.max(insets.bottom, theme.spacing.padding.base);

  return (
    <View
      testID={SNACKBAR_DOCK_TEST_ID}
      pointerEvents="box-none"
      style={[dockStyle, { paddingBottom }]}
    >
      <Snackbar key={snackbar.id} snackbar={snackbar} onDismiss={layer.dismissSnackbar} />
    </View>
  );
}

type SnackbarDockProps = {
  layer: SnackbarLayer;
  snackbar: SnackbarMessage;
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
