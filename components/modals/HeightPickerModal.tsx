import { Button } from 'platework/src/components/Button';
import { WheelPicker } from 'platework/src/components/WheelPicker';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

import { FullScreenModal } from './FullScreenModal';

const FEET_ITEMS = Array.from({ length: 8 }, (_, i) => String(i + 1));
const INCHES_ITEMS = Array.from({ length: 12 }, (_, i) => String(i).padStart(2, '0'));

function totalInchesToPickerIndices(totalInches: number): {
  feetIndex: number;
  inchesIndex: number;
} {
  const totalRounded = Math.round(totalInches);
  const feet = Math.max(1, Math.min(8, Math.floor(totalRounded / 12)));
  const inches = Math.max(0, Math.min(11, totalRounded % 12));
  return { feetIndex: feet - 1, inchesIndex: inches };
}

function pickerIndicesToTotalInches(feetIndex: number, inchesIndex: number): number {
  return (feetIndex + 1) * 12 + inchesIndex;
}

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

  const initial = totalInchesToPickerIndices(totalInches || 67);
  const pickerKeyDeps = [visible ? totalInches : null];
  const [feetIndex, setFeetIndex] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? initial.feetIndex : previous.value),
    pickerKeyDeps
  );
  const [inchesIndex, setInchesIndex] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? initial.inchesIndex : previous.value),
    pickerKeyDeps
  );
  const [pickerKey] = useKeyedState<number>((previous) => {
    if (previous === undefined) {
      return 0;
    }

    if (visible) {
      return previous.value + 1;
    }

    return previous.value;
  }, pickerKeyDeps);

  const displayFeet = feetIndex + 1;
  const displayInches = inchesIndex;

  const handleConfirm = useCallback(() => {
    onHeightSelect(pickerIndicesToTotalInches(feetIndex, inchesIndex));
    onClose();
  }, [feetIndex, inchesIndex, onHeightSelect, onClose]);

  const cardBg = theme.colors.background.card;
  const textPrimary = theme.colors.text.primary;
  const textMuted = theme.colors.text.secondary;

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
                color: textMuted,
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
      <View className="flex-1 items-center px-5 pt-8">
        <View className="mb-8 items-center">
          <View className="flex-row items-end">
            <Text
              style={{
                color: textPrimary,
                fontSize: 80,
                fontWeight: '300',
                letterSpacing: -2,
                lineHeight: 88,
              }}
            >
              {displayFeet}
            </Text>
            <Text
              style={{
                color: theme.colors.accent.primary,
                fontSize: 26,
                fontWeight: '700',
                lineHeight: 36,
                marginBottom: 10,
                marginLeft: 4,
                marginRight: 12,
              }}
            >
              ft
            </Text>
            <Text
              style={{
                color: textPrimary,
                fontSize: 80,
                fontWeight: '300',
                letterSpacing: -2,
                lineHeight: 88,
              }}
            >
              {String(displayInches).padStart(2, '0')}
            </Text>
            <Text
              style={{
                color: theme.colors.accent.primary,
                fontSize: 26,
                fontWeight: '700',
                lineHeight: 36,
                marginBottom: 10,
                marginLeft: 4,
              }}
            >
              in
            </Text>
          </View>
          <Text
            style={{
              color: textMuted,
              fontSize: 10,
              fontWeight: '600',
              marginTop: 4,
            }}
          >
            {t('heightPicker.selectedHeight')}
          </Text>
        </View>

        <SkinBox
          className="w-full"
          style={{ backgroundColor: cardBg, borderRadius: 24, overflow: 'hidden' }}
        >
          <View className="flex-row px-6 pb-1 pt-5">
            <Text
              className="flex-1 text-center"
              style={{
                color: textMuted,
                fontSize: 10,
                fontWeight: '600',
              }}
            >
              {t('heightPicker.feet')}
            </Text>
            <View style={{ width: 24 }} />
            <Text
              className="flex-1 text-center"
              style={{
                color: textMuted,
                fontSize: 10,
                fontWeight: '600',
              }}
            >
              {t('heightPicker.inches')}
            </Text>
          </View>

          <View className="flex-row items-center px-4 pb-2">
            <WheelPicker
              key={`feet-${pickerKey}`}
              selectedIndex={feetIndex}
              items={FEET_ITEMS}
              onSelect={setFeetIndex}
              suffix=" ft"
            />
            <View style={{ width: 24 }} />
            <WheelPicker
              key={`inches-${pickerKey}`}
              selectedIndex={inchesIndex}
              items={INCHES_ITEMS}
              onSelect={setInchesIndex}
              suffix=" in"
            />
          </View>
        </SkinBox>
      </View>
    </FullScreenModal>
  );
}
