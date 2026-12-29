import { Snackbar, type SnackbarMessage } from 'platework/src/components/Snackbar';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type SnackbarLayer, SnackbarLayerContext } from '@/context/snackbarLayer';
import { useTheme } from '@/hooks/useTheme';
import { useBottomBarHeight } from '@/utils/bottomBarInset';
import { errorHaptic } from '@/utils/feedbackHaptics';
import {
  createOutsideTouchDismissal,
  isInsideSnackbarDock,
  SNACKBAR_DOCK_TEST_ID,
  type SnackbarHostEntry,
  topSnackbarHost,
  topSnackbarHostIsRoot,
} from '@/utils/snackbarLayer';
import {
  registerSnackbarService,
  type SnackbarOptions,
  unregisterSnackbarService,
} from '@/utils/snackbarService';
import { snackbarDurationMs, type SnackbarKind } from '@/utils/snackbarTiming';
import { useWebBottomDockLayerStyle } from '@/utils/webPhoneFrame';

type SnackbarContextType = {
  showSnackbar: (type: SnackbarKind, message: string, options?: SnackbarOptions) => void;
  dismissSnackbar: (id: number) => void;
};

const SnackbarContext = createContext<SnackbarContextType | undefined>(undefined);

type ActiveSnackbar = SnackbarMessage & { durationMs: number };

function recommendedTimeoutMs(durationMs: number): Promise<number> {
  if (Platform.OS !== 'android') {
    return Promise.resolve(durationMs);
  }

  return AccessibilityInfo.getRecommendedTimeoutMillis(durationMs).catch(() => durationMs);
}

export function SnackbarProvider({ children }: { children: ReactNode }) {
  const [snackbar, setSnackbar] = useState<ActiveSnackbar | null>(null);
  const [hosts, setHosts] = useState<SnackbarHostEntry[]>([]);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const theme = useTheme();
  const lastIdRef = useRef(0);
  const isShowing = snackbar !== null;

  const [outsideTouch] = useState(() =>
    createOutsideTouchDismissal({ dismissAll: () => setSnackbar(null) })
  );

  useEffect(() => {
    outsideTouch.setShowing(isShowing);
  }, [outsideTouch, isShowing]);

  const showSnackbar = useCallback(
    (type: SnackbarKind, message: string, options?: SnackbarOptions) => {
      if (type === 'error') {
        errorHaptic();
      }

      lastIdRef.current += 1;
      const hasAction = Boolean(options?.action || options?.secondaryAction);
      const durationMs = snackbarDurationMs(type, { duration: options?.duration, hasAction });

      setSnackbar({
        id: lastIdRef.current,
        durationMs,
        type,
        message,
        subtitle: options?.subtitle,
        action: options?.action ?? (durationMs === 0 ? t('snackbar.ok') : undefined),
        onAction: options?.onAction,
        secondaryAction: options?.secondaryAction,
        onSecondaryAction: options?.onSecondaryAction,
        onPress: options?.onPress,
      });

      if (Platform.OS !== 'web') {
        AccessibilityInfo.announceForAccessibility(
          options?.subtitle ? `${message}. ${options.subtitle}` : message
        );
      }
    },
    [t]
  );

  const dismissSnackbar = useCallback((id: number) => {
    setSnackbar((current) => (current?.id === id ? null : current));
  }, []);

  const registerHost = useCallback((id: number, isRoot = false) => {
    setHosts((prev) => [...prev, { id, isRoot }]);
    return () => setHosts((prev) => prev.filter((host) => host.id !== id));
  }, []);

  useEffect(() => {
    if (!snackbar || snackbar.durationMs <= 0) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    let isReplaced = false;
    void recommendedTimeoutMs(snackbar.durationMs).then((timeoutMs) => {
      if (!isReplaced) {
        timer = setTimeout(() => dismissSnackbar(snackbar.id), timeoutMs);
      }
    });

    return () => {
      isReplaced = true;
      clearTimeout(timer);
    };
  }, [snackbar, dismissSnackbar]);

  useEffect(() => {
    registerSnackbarService(showSnackbar);
    return () => {
      unregisterSnackbarService();
    };
  }, [showSnackbar]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !isShowing) {
      return;
    }

    const onPointerDown = (event: PointerEvent) => {
      if (isInsideSnackbarDock(event.target)) {
        return;
      }

      setSnackbar(null);
    };

    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [isShowing]);

  const bottomBar = useBottomBarHeight();
  const paddingBottom =
    bottomBar > 0 ? bottomBar : Math.max(insets.bottom, theme.spacing.padding.base);
  const webBottomDockStyle = useWebBottomDockLayerStyle();

  const value = useMemo(() => ({ showSnackbar, dismissSnackbar }), [showSnackbar, dismissSnackbar]);

  const layer = useMemo<SnackbarLayer>(
    () => ({
      snackbar,
      dismissSnackbar,
      topHostId: topSnackbarHost(hosts.map((host) => host.id)),
      topHostIsRoot: topSnackbarHostIsRoot(hosts),
      registerHost,
      onSnackbarTouchStart: outsideTouch.onSnackbarTouchStart,
    }),
    [snackbar, dismissSnackbar, hosts, registerHost, outsideTouch]
  );

  return (
    <SnackbarContext.Provider value={value}>
      <SnackbarLayerContext.Provider value={layer}>
        {Platform.OS === 'web' ? (
          <>
            {children}
            <View
              testID={SNACKBAR_DOCK_TEST_ID}
              pointerEvents="box-none"
              style={[webBottomDockStyle, { paddingBottom }]}
            >
              {snackbar && layer.topHostIsRoot ? (
                <Snackbar key={snackbar.id} snackbar={snackbar} onDismiss={dismissSnackbar} />
              ) : null}
            </View>
          </>
        ) : (
          <View
            collapsable={false}
            style={{ flex: 1 }}
            onStartShouldSetResponderCapture={outsideTouch.onAppTouchStart}
          >
            {children}
          </View>
        )}
      </SnackbarLayerContext.Provider>
    </SnackbarContext.Provider>
  );
}

export function useSnackbar() {
  const context = useContext(SnackbarContext);
  if (context === undefined) {
    throw new Error('useSnackbar must be used within a SnackbarProvider');
  }

  return context;
}
