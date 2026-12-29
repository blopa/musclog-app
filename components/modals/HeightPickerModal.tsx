import { Button } from 'platework/src/components/Button';
import { clampHeightInches, HeightPicker } from 'platework/src/components/HeightPicker';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

import { FullScreenModal } from './FullScreenModal';

const DEFAULT_HEIGHT_INCHES = 67;

type HeightPickerModalProps = {
  onClose: () => void;
  onHeightSelect: (totalInches: number) => void;
  totalInches: number;
  title: string;
  visible: boolean;
};

export function HeightPickerModal({
  visible,
  onClose,
  totalInches,
  onHeightSelect,
  title,
}: HeightPickerModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const pickerKeyDeps = [visible ? totalInches : null];
  const [height, setHeight] = useKeyedState<number>(
    (previous) =>
      previous === undefined || visible
        ? clampHeightInches(totalInches || DEFAULT_HEIGHT_INCHES)
        : previous.value,
    pickerKeyDeps
  );
  const [pickerKey] = useKeyedState<number>(
    (previous) => (previous === undefined ? 0 : previous.value + (visible ? 1 : 0)),
    pickerKeyDeps
  );

  const handleConfirm = useCallback(() => {
    onHeightSelect(height);
    onClose();
  }, [height, onHeightSelect, onClose]);

  return (
    <FullScreenModal
      footer={
        <View className="w-full items-center gap-4">
          <Button
            label={t('heightPicker.confirmHeight')}
            onPress={handleConfirm}
            size="md"
            variant="gradientCta"
            width="full"
          />
          <Pressable hitSlop={16} onPress={onClose}>
            <Text
              style={{
                color: theme.colors.text.secondary,
                fontSize: 11,
                fontWeight: '600',
              }}
            >
              {t('heightPicker.cancel')}
            </Text>
          </Pressable>
        </View>
      }
      onClose={onClose}
      scrollable={false}
      showHeader
      title={title}
      visible={visible}
    >
      <HeightPicker
        key={pickerKey}
        value={height}
        onChange={setHeight}
        labels={{
          caption: t('heightPicker.selectedHeight'),
          feet: t('heightPicker.feet'),
          inches: t('heightPicker.inches'),
        }}
      />
    </FullScreenModal>
  );
}
