import { Check } from 'lucide-react-native';
import { Platform, Pressable, Text, View } from 'react-native';

import { DialogSurface } from '@/components/modals/DialogSurface';
import { ModalScrollBody } from '@/components/modals/ModalScrollBody';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { Modal } from '@/components/theme/Modal';
import { SurfaceColorProvider } from '@/context/SurfaceColorContext';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import { useWebModalLayerStyle } from '@/utils/webPhoneFrame';

interface SelectOption {
  label: string;
  value: string;
}

interface SelectModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  options: SelectOption[];
  selectedValue: string;
  onSelect: (val: string) => void;
}

export function SelectModal({
  visible,
  onClose,
  title,
  options,
  selectedValue,
  onSelect,
}: SelectModalProps) {
  const theme = useTheme();
  const { skin } = theme;
  const plated = isPlated(skin);

  const webBackdropStyle = useWebModalLayerStyle({ variant: 'centered' });

  const dialogContent = (
    <>
      <View
        className="border-b border-border-dark px-4 py-5"
        style={{ backgroundColor: plated ? 'transparent' : theme.colors.background.cardElevated }}
      >
        <Text className="text-xl font-bold text-text-primary">{title}</Text>
      </View>

      <ModalScrollBody style={{ maxHeight: 320 }}>
        {options.map((option) => {
          const isSelected = option.value === selectedValue;
          return (
            <Pressable
              key={option.value}
              className="overflow-hidden"
              style={{
                borderBottomWidth: theme.borderWidth.thin,
                borderBottomColor: theme.colors.border.dark,
                backgroundColor: isSelected ? `${theme.colors.accent.primary}15` : 'transparent',
              }}
              onPress={() => onSelect(option.value)}
            >
              <View className="flex-row items-center justify-between px-4 py-4">
                <Text
                  className="min-w-0 flex-1 text-base font-medium"
                  style={{
                    color: isSelected ? theme.colors.accent.primary : theme.colors.text.primary,
                  }}
                >
                  {option.label}
                </Text>
                {isSelected ? (
                  <View className="shrink-0 justify-center pl-2">
                    {plated ? (
                      <SkinSurface
                        tone="primary"
                        plate="none"
                        outline="regular"
                        radius={4}
                        faceStyle={{ padding: 3 }}
                      >
                        <Check size={theme.iconSize.sm} color={skin.tones.primary.ink} />
                      </SkinSurface>
                    ) : (
                      <Check size={theme.iconSize.sm} color={theme.colors.accent.primary} />
                    )}
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </ModalScrollBody>
    </>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent={Platform.OS !== 'web'}
    >
      <Pressable
        className="flex-1 items-center justify-center p-4"
        style={[{ backgroundColor: theme.colors.overlay.scrim60 }, webBackdropStyle]}
        onPress={onClose}
      >
        <DialogSurface
          maxWidth={theme.size['384']}
          flatClassName="rounded-control"
          flatStyle={{ backgroundColor: theme.colors.background.cardElevated }}
          swallowsPress
          testID="select-skin-surface"
        >
          <SurfaceColorProvider color={theme.colors.background.cardElevated}>
            {dialogContent}
          </SurfaceColorProvider>
        </DialogSurface>
      </Pressable>
    </Modal>
  );
}
