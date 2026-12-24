import { Text, View } from 'react-native';
import { initialWindowMetrics } from 'react-native-safe-area-context';

import { useBootColors } from '@/hooks/useBootColors';
import { useBootProgressDisplay } from '@/hooks/useBootProgressDisplay';
import i18n from '@/lang/lang';

const BOTTOM_INSET = initialWindowMetrics?.insets.bottom ?? 0;

export function BootProgressBar({ palette }: { palette?: ReturnType<typeof useBootColors> }) {
  const bootColors = useBootColors();
  const colors = palette ?? bootColors;
  const { visible, ratio: rawRatio } = useBootProgressDisplay();

  if (!visible) {
    return null;
  }

  const ratio = Math.min(1, Math.max(0, rawRatio));
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const percent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(ratio);

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: BOTTOM_INSET + 72,
        alignItems: 'center',
      }}
    >
      <View style={{ width: '70%', maxWidth: 280, alignItems: 'center' }}>
        <Text
          style={{
            marginBottom: 12,
            color: colors.textTertiary,
            fontSize: 13,
            textAlign: 'center',
          }}
        >
          {i18n.t('common.bootMayTakeMinutes')}
        </Text>
        <View
          style={{
            width: '100%',
            height: 6,
            borderRadius: 999,
            overflow: 'hidden',
            backgroundColor: colors.surfaceAccent,
          }}
        >
          <View
            style={{
              width: `${ratio * 100}%`,
              height: '100%',
              borderRadius: 999,
              backgroundColor: colors.brandPrimary,
            }}
          />
        </View>
        <Text
          style={{
            marginTop: 8,
            color: colors.textTertiary,
            fontSize: 12,
            fontWeight: '600',
          }}
        >
          {percent}
        </Text>
      </View>
    </View>
  );
}
