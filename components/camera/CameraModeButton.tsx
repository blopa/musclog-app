import {
  ChevronDown,
  FileText,
  type LucideIcon,
  ScanBarcode,
  ScanLine,
  Sparkles,
} from 'lucide-react-native';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import type { CameraSelection } from '@/constants/camera';
import { useTheme } from '@/hooks/useTheme';

const MODE_LABEL_KEYS = {
  auto: 'food.aiCamera.modes.auto',
  'barcode-scan': 'food.aiCamera.modes.barcodeScan',
  'ai-label-scan': 'food.aiCamera.modes.labelScan',
  'ai-meal-photo': 'food.aiCamera.modes.mealPhoto',
} as const satisfies Record<CameraSelection, string>;

const MODE_DESCRIPTION_KEYS = {
  auto: 'food.aiCamera.modeDescriptions.auto',
  'barcode-scan': 'food.aiCamera.modeDescriptions.barcode',
  'ai-label-scan': 'food.aiCamera.modeDescriptions.label',
  'ai-meal-photo': 'food.aiCamera.modeDescriptions.meal',
} as const satisfies Record<CameraSelection, string>;

const LABEL_WITHOUT_AI_KEYS = {
  label: 'food.aiCamera.modes.liveLabelScan',
  description: 'food.aiCamera.modeDescriptions.liveLabel',
} as const;

const modeLabelKey = (mode: CameraSelection, isAiEnabled: boolean) =>
  mode === 'ai-label-scan' && !isAiEnabled ? LABEL_WITHOUT_AI_KEYS.label : MODE_LABEL_KEYS[mode];

const modeDescriptionKey = (mode: CameraSelection, isAiEnabled: boolean) =>
  mode === 'ai-label-scan' && !isAiEnabled
    ? LABEL_WITHOUT_AI_KEYS.description
    : MODE_DESCRIPTION_KEYS[mode];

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
  const label = t(modeLabelKey(selection, isAiEnabled));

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

  const modes: { mode: CameraSelection; icon: LucideIcon; available: boolean }[] = [
    { mode: 'auto', icon: ScanLine, available: true },
    { mode: 'barcode-scan', icon: ScanBarcode, available: true },
    { mode: 'ai-label-scan', icon: FileText, available: canReadLabel },
    { mode: 'ai-meal-photo', icon: Sparkles, available: canReadMeal },
  ];

  const items: BottomPopUpMenuItem[] = modes
    .filter((entry) => entry.available)
    .map((entry) => ({
      icon: entry.icon,
      iconColor: theme.colors.text.secondary,
      title: t(modeLabelKey(entry.mode, isAiEnabled)),
      description: t(modeDescriptionKey(entry.mode, isAiEnabled)),
      selected: entry.mode === selection,
      testID: `camera-mode-${entry.mode}`,
      onPress: () => onSelect(entry.mode),
    }));

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={t('food.aiCamera.modeMenuTitle')}
      items={items}
    />
  );
}
