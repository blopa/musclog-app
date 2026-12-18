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
import { AccessibilityInfo, Platform, View, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Snackbar, type SnackbarType } from '@/components/Snackbar';
import { type SnackbarLayer, SnackbarLayerContext } from '@/context/snackbarLayer';
import { useTheme } from '@/hooks/useTheme';
import { useBottomBarHeight } from '@/utils/bottomBarInset';
import { errorHaptic } from '@/utils/feedbackHaptics';
import { createOutsideTouchDismissal, topSnackbarHost } from '@/utils/snackbarLayer';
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

type ActiveSnackbar = SnackbarType & { durationMs: number };

function recommendedTimeoutMs(durationMs: number): Promise<number> {
  if (Platform.OS !== 'android') {
    return Promise.resolve(durationMs);
  }

  return AccessibilityInfo.getRecommendedTimeoutMillis(durationMs).catch(() => durationMs);
}

export function SnackbarProvider({ children }: { children: ReactNode }) {
  const [snackbar, setSnackbar] = useState<ActiveSnackbar | null>(null);
  const [hostIds, setHostIds] = useState<number[]>([]);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const theme = useTheme();
  const webDockRef = useRef<ViewInstance>(null);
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

  const registerHost = useCallback((id: number) => {
    setHostIds((prev) => [...prev, id]);
    return () => setHostIds((prev) => prev.filter((hostId) => hostId !== id));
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
      const dock = webDockRef.current as unknown as HTMLElement | null;
      if (dock && event.target instanceof Node && dock.contains(event.target)) {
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
      topHostId: topSnackbarHost(hostIds),
      registerHost,
      onSnackbarTouchStart: outsideTouch.onSnackbarTouchStart,
    }),
    [snackbar, dismissSnackbar, hostIds, registerHost, outsideTouch]
  );

  return (
    <SnackbarContext.Provider value={value}>
      <SnackbarLayerContext.Provider value={layer}>
        {Platform.OS === 'web' ? (
          <>
            {children}
            <View
              ref={webDockRef}
              testID="snackbar-dock"
              pointerEvents="box-none"
              style={[webBottomDockStyle, { paddingBottom }]}
            >
              {snackbar ? (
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
