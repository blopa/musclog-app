import { ChevronDown, ChevronUp, Minus, Plus } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { SkinBox, SkinPressable } from 'platework/src/skin/SkinBox';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { OPTICAL_MAX_DISPLAY_FPS } from '@/utils/optical/bench';
import { OPTICAL_PRESETS, type OpticalPresetId } from '@/utils/optical/presets';

const PRESET_IDS = OPTICAL_PRESETS.map((preset) => preset.id);

interface OpticalQualityControlsProps {
  presetId: OpticalPresetId;
  fps: number;
  onPresetChange: (presetId: OpticalPresetId) => void;
  onFpsChange: (fps: number) => void;
  estimatedSeconds?: number;
}

export function OpticalQualityControls({
  presetId,
  fps,
  onPresetChange,
  onFpsChange,
  estimatedSeconds,
}: OpticalQualityControlsProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  const presetIndex = Math.max(0, PRESET_IDS.indexOf(presetId));
  const stepPreset = (delta: number) => {
    const next = PRESET_IDS[presetIndex + delta];
    if (next) {
      onPresetChange(next);
    }
  };

  return (
    <View className="w-full gap-2">
      <Pressable
        className="flex-row items-center justify-center gap-2 py-2"
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((previous) => !previous)}
      >
        <Text className="text-sm font-semibold" style={{ color: theme.colors.accent.primary }}>
          {t('opticalTransfer.quality.trigger')}
        </Text>
        {expanded ? (
          <ChevronIndicator
            compact
            icon={ChevronUp}
            color={theme.colors.accent.primary}
            size={theme.iconSize.sm}
          />
        ) : (
          <ChevronIndicator
            compact
            icon={ChevronDown}
            color={theme.colors.accent.primary}
            size={theme.iconSize.sm}
          />
        )}
      </Pressable>

      {expanded ? (
        <SkinBox
          className="gap-4 rounded-card p-4"
          style={{ backgroundColor: theme.colors.background.card }}
        >
          <StepperRow
            canDecrease={fps > 1}
            canIncrease={fps < OPTICAL_MAX_DISPLAY_FPS}
            hint={t('opticalTransfer.quality.speedHint')}
            label={t('opticalTransfer.quality.speed')}
            onDecrease={() => onFpsChange(Math.max(1, fps - 1))}
            onIncrease={() => onFpsChange(Math.min(OPTICAL_MAX_DISPLAY_FPS, fps + 1))}
            value={t('opticalTransfer.quality.speedValue', { fps })}
          />

          <StepperRow
            canDecrease={presetIndex > 0}
            canIncrease={presetIndex < PRESET_IDS.length - 1}
            hint={
              estimatedSeconds
                ? t('opticalTransfer.quality.sizeHintWithTime', { seconds: estimatedSeconds })
                : t('opticalTransfer.quality.sizeHint')
            }
            label={t('opticalTransfer.quality.size')}
            onDecrease={() => stepPreset(-1)}
            onIncrease={() => stepPreset(1)}
            value={t(`opticalTransfer.quality.density.${presetId}`)}
          />

          <Text className="text-xs" style={{ color: theme.colors.text.tertiary }}>
            {t('opticalTransfer.quality.sizeRestartsNote')}
          </Text>
        </SkinBox>
      ) : null}
    </View>
  );
}

function StepperRow({
  label,
  value,
  hint,
  canDecrease,
  canIncrease,
  onDecrease,
  onIncrease,
}: {
  label: string;
  value: string;
  hint: string;
  canDecrease: boolean;
  canIncrease: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
}) {
  const theme = useTheme();

  return (
    <View className="gap-1">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="flex-1 text-sm font-semibold text-text-primary">{label}</Text>

        <View className="flex-row items-center gap-3">
          <StepperButton disabled={!canDecrease} icon="minus" onPress={onDecrease} />
          <Text
            className="text-center text-sm font-semibold text-text-primary"
            style={{ minWidth: theme.size['20'] }}
          >
            {value}
          </Text>
          <StepperButton disabled={!canIncrease} icon="plus" onPress={onIncrease} />
        </View>
      </View>
      <Text className="text-xs text-text-tertiary">{hint}</Text>
    </View>
  );
}

function StepperButton({
  icon,
  disabled,
  onPress,
}: {
  icon: 'minus' | 'plus';
  disabled: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const color = disabled ? theme.colors.text.tertiary : theme.colors.text.primary;
  const Icon = icon === 'minus' ? Minus : Plus;

  return (
    <SkinPressable
      accessibilityRole="button"
      accessibilityLabel={t(icon === 'minus' ? 'common.a11y.decrease' : 'common.a11y.increase')}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      style={{
        alignItems: 'center',
        backgroundColor: theme.colors.background.cardElevated,
        borderRadius: theme.borderRadius.sm,
        height: theme.size['10'],
        justifyContent: 'center',
        opacity: disabled ? 0.4 : 1,
        width: theme.size['10'],
      }}
    >
      <Icon color={color} size={theme.iconSize.md} />
    </SkinPressable>
  );
}
