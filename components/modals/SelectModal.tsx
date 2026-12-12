import { Check } from 'lucide-react-native';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { Modal } from '@/components/theme/Modal';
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

function SelectModalContent({
  visible,
  onClose,
  title,
  options,
  selectedValue,
  onSelect,
  plated,
}: SelectModalProps & { plated: boolean }) {
  const theme = useTheme();

  const webBackdropStyle = useWebModalLayerStyle({ variant: 'centered' });

  const dialogContent = (
    <>
      <View
        className="border-b border-border-dark px-4 py-5"
        style={{ backgroundColor: plated ? 'transparent' : theme.colors.background.cardElevated }}
      >
        <Text className="text-xl font-bold text-text-primary">{title}</Text>
      </View>

      <ScrollView style={{ maxHeight: 320 }}>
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
                    {plated && theme.skin.tones ? (
                      <SkinSurface
                        tone="primary"
                        plate="none"
                        outline="regular"
                        radius={4}
                        faceStyle={{ padding: 3 }}
                      >
                        <Check size={theme.iconSize.sm} color={theme.skin.tones.primary.ink} />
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
      </ScrollView>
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
        {plated ? (
          <Pressable
            className="w-full"
            style={{ maxWidth: theme.size['384'] }}
            onPress={(e) => e.stopPropagation()}
          >
            <SkinSurface
              tone="dark"
              tier="slab"
              plate="lg"
              outline="strong"
              cutScale={0.75}
              faceStyle={{ padding: (theme.skin.cut.chamfer + theme.skin.cut.jitter) * 0.75 }}
              testID="select-skin-surface"
            >
              {dialogContent}
            </SkinSurface>
          </Pressable>
        ) : (
          <Pressable
            className="w-full overflow-hidden rounded-control border border-border-dark"
            style={{
              backgroundColor: theme.colors.background.cardElevated,
              maxWidth: theme.size['384'],
            }}
            onPress={(e) => e.stopPropagation()}
          >
            {dialogContent}
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}

export function SelectModal(props: SelectModalProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? (
    <SelectModalContent {...props} plated />
  ) : (
    <SelectModalContent {...props} plated={false} />
  );
}
