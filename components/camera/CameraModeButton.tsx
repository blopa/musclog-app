import { ChevronDown } from 'lucide-react-native';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { cameraModeCopy } from '@/components/camera/cameraModeCopy';
import type { CameraSelection } from '@/constants/camera';
import { useTheme } from '@/hooks/useTheme';

type CameraModeButtonProps = {
  selection: CameraSelection;
  isAiEnabled: boolean;
  disabled: boolean;
  onPress: () => void;
  isSmallScreen?: boolean;
};

function ModeButtonContent({ label, color }: { label: string; color: string }) {
  const theme = useTheme();

  return (
    <View className="flex-row items-center justify-center gap-1.5">
      <Text className="font-bold" style={{ fontSize: theme.typography.fontSize.sm, color }}>
        {label}
      </Text>
      <ChevronDown size={theme.iconSize.sm} color={color} />
    </View>
  );
}

function PlatedModeButtonFace({ label }: { label: string }) {
  const theme = useTheme();
  const skin = usePlatedSkin();

  return (
    <SkinSurface
      tone="paper"
      plate="sm"
      outline="regular"
      radius={theme.borderRadius.control}
      faceStyle={{ paddingHorizontal: 14, paddingVertical: 8 }}
    >
      <ModeButtonContent label={label} color={skin.tones.paper.ink} />
    </SkinSurface>
  );
}

export function CameraModeButton({
  selection,
  isAiEnabled,
  disabled,
  onPress,
  isSmallScreen = false,
}: CameraModeButtonProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const label = t(cameraModeCopy(selection, { isAiEnabled }).labelKey);

  return (
    <View className={isSmallScreen ? 'mb-3 items-center' : 'mb-6 items-center'}>
      <Pressable
        testID="camera-mode-button"
        accessibilityRole="button"
        accessibilityLabel={t('food.aiCamera.modeButtonLabel', { mode: label })}
        accessibilityState={{ disabled }}
        onPress={onPress}
        disabled={disabled}
        style={{ opacity: disabled ? theme.colors.opacity.medium : 1 }}
      >
        {isPlated(theme.skin) ? (
          <PlatedModeButtonFace label={label} />
        ) : (
          <View
            className="rounded-control px-3.5 py-2"
            style={{
              backgroundColor: theme.colors.background.scrim80,
              borderWidth: theme.borderWidth.thin,
              borderColor: theme.colors.overlay.alwaysWhite20,
            }}
          >
            <ModeButtonContent label={label} color={theme.colors.text.alwaysWhite} />
          </View>
        )}
      </Pressable>
    </View>
  );
}

type CameraModeMenuProps = {
  visible: boolean;
  selection: CameraSelection;
  isAiEnabled: boolean;
  canReadLabel: boolean;
  canReadMeal: boolean;
  onSelect: (mode: CameraSelection) => void;
  onClose: () => void;
};

export function CameraModeMenu({
  visible,
  selection,
  isAiEnabled,
  canReadLabel,
  canReadMeal,
  onSelect,
  onClose,
}: CameraModeMenuProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const availability: Record<CameraSelection, boolean> = {
    auto: true,
    'barcode-scan': true,
    'ai-label-scan': canReadLabel,
    'ai-meal-photo': canReadMeal,
  };

  const items: BottomPopUpMenuItem[] = (Object.keys(availability) as CameraSelection[])
    .filter((mode) => availability[mode])
    .map((mode) => {
      const copy = cameraModeCopy(mode, { isAiEnabled });

      return {
        icon: copy.Icon,
        iconColor: theme.colors.text.secondary,
        title: t(copy.labelKey),
        description: t(copy.descriptionKey),
        selected: mode === selection,
        testID: `camera-mode-${mode}`,
        onPress: () => onSelect(mode),
      };
    });

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={t('food.aiCamera.modeMenuTitle')}
      items={items}
    />
  );
}
