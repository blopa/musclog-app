import { FileText, type LucideIcon, ScanBarcode, Sparkles } from 'lucide-react-native';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import type { CameraMode } from '@/constants/camera';
import { useTheme } from '@/hooks/useTheme';

type ModePickerTabProps = {
  mode: CameraMode;
  activeMode: CameraMode;
  icon: LucideIcon;
  label: string;
  disabled: boolean;
  isSmallScreen: boolean;
  onSelect: (mode: CameraMode) => void;
};

function PlatedModePickerTab({
  mode,
  activeMode,
  icon: Icon,
  label,
  disabled,
  isSmallScreen,
  onSelect,
}: ModePickerTabProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const isActive = mode === activeMode;
  const tone = isActive ? skin.tones.primary : skin.tones.paper;
  const color = tone.ink;
  const content = (
    <>
      <Icon size={theme.iconSize.md} color={color} />
      {!isSmallScreen ? (
        <Text
          className="shrink text-center font-bold"
          style={{ fontSize: theme.typography.fontSize.xs, color }}
        >
          {label}
        </Text>
      ) : null}
    </>
  );
  const faceStyle = {
    alignItems: 'center' as const,
    flexDirection: 'row' as const,
    gap: theme.spacing.gap.xs,
    justifyContent: 'center' as const,
    paddingHorizontal: 4,
    paddingVertical: isSmallScreen ? 6 : 8,
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: isActive }}
      accessibilityLabel={label}
      onPress={() => onSelect(mode)}
      disabled={disabled}
      className="min-w-0 flex-1"
      style={{ opacity: disabled ? theme.colors.opacity.medium : 1 }}
    >
      {isActive ? (
        <SkinSurface
          tone="primary"
          plate="sm"
          outline="regular"
          radius={theme.borderRadius.control}
          faceStyle={faceStyle}
        >
          {content}
        </SkinSurface>
      ) : (
        <View
          style={{
            borderColor: 'transparent',
            borderWidth: skin.outline.regular,
            marginBottom: skin.plateOffset.sm,
            marginRight: skin.plateOffset.sm,
            ...faceStyle,
          }}
        >
          {content}
        </View>
      )}
    </Pressable>
  );
}

function ModePickerTab({
  mode,
  activeMode,
  icon: Icon,
  label,
  disabled,
  isSmallScreen,
  onSelect,
}: ModePickerTabProps) {
  const theme = useTheme();
  const isActive = mode === activeMode;
  const color = isActive ? theme.colors.text.onAccent : theme.colors.overlay.alwaysWhite70;

  if (isPlated(theme.skin)) {
    return (
      <PlatedModePickerTab
        mode={mode}
        activeMode={activeMode}
        icon={Icon}
        label={label}
        disabled={disabled}
        isSmallScreen={isSmallScreen}
        onSelect={onSelect}
      />
    );
  }

  return (
    <Pressable
      onPress={() => onSelect(mode)}
      disabled={disabled}
      className="flex-1 rounded-control px-2"
      style={[
        {
          overflow: 'hidden',
          paddingVertical: isSmallScreen ? 8 : 10,
          opacity: disabled ? theme.colors.opacity.medium : 1,
        },
        isActive ? { backgroundColor: 'transparent' } : {},
      ]}
    >
      {isActive ? (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderRadius: theme.borderRadius.md,
            backgroundColor: theme.colors.accent.primary,
          }}
        />
      ) : null}
      <View className="flex-row items-center justify-center gap-1.5">
        <Icon size={theme.iconSize.md} color={color} />
        {!isSmallScreen ? (
          <Text className="font-bold" style={{ fontSize: theme.typography.fontSize.xs, color }}>
            {label}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

type SmartCameraModePickerProps = {
  cameraMode: CameraMode;
  disabled: boolean;
  isSmallScreen: boolean;
  isAiEnabled: boolean;
  isAIVisionEnabled: boolean;
  onModeChange: (mode: CameraMode) => void;
};

export function SmartCameraModePicker({
  cameraMode,
  disabled,
  isSmallScreen,
  isAiEnabled,
  isAIVisionEnabled,
  onModeChange,
}: SmartCameraModePickerProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const tabs: { mode: CameraMode; icon: LucideIcon; label: string }[] = [
    { icon: ScanBarcode, label: t('food.aiCamera.modes.barcodeScan'), mode: 'barcode-scan' },
    {
      icon: FileText,
      label: t(isAiEnabled ? 'food.aiCamera.modes.labelScan' : 'food.aiCamera.modes.liveLabelScan'),
      mode: 'ai-label-scan',
    },
    ...(isAIVisionEnabled
      ? [
          {
            icon: Sparkles,
            label: t('food.aiCamera.modes.mealPhoto'),
            mode: 'ai-meal-photo' as const,
          },
        ]
      : []),
  ];

  const tabButtons = tabs.map((tab) => (
    <ModePickerTab
      activeMode={cameraMode}
      disabled={disabled}
      icon={tab.icon}
      isSmallScreen={isSmallScreen}
      key={tab.mode}
      label={tab.label}
      mode={tab.mode}
      onSelect={onModeChange}
    />
  ));

  return (
    <View className={isSmallScreen ? 'mb-3 w-full items-center' : 'mb-6 w-full items-center'}>
      {isPlated(theme.skin) ? (
        <SkinSurface
          tone="paper"
          plate="md"
          outline="strong"
          radius={theme.borderRadius.card}
          className="w-full max-w-sm"
          faceStyle={{ alignItems: 'stretch', flexDirection: 'row', padding: 6 }}
        >
          {tabButtons}
        </SkinSurface>
      ) : (
        <View
          className="w-full max-w-sm flex-row items-stretch justify-between rounded-card p-1.5"
          style={{
            backgroundColor: theme.colors.background.scrim80,
            borderWidth: theme.borderWidth.thin,
            borderColor: theme.colors.overlay.alwaysWhite20,
          }}
        >
          {tabButtons}
        </View>
      )}
    </View>
  );
}
