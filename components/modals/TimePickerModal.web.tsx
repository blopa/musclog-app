import { Button } from 'platework/src/components/Button';
import { WheelPicker } from 'platework/src/components/WheelPicker';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinBox, SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { fitFontSize } from 'platework/src/utils/fitText';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';

import { FullScreenModal } from './FullScreenModal';

const ITEM_HEIGHT = 52;
const VISIBLE_ITEMS = 5;
const WHEEL_WIDTH = 80;
const CLOCK_SIDE_PADDING = 20;
const CLOCK_PERIOD_LABEL_ROOM = 56;

type TimePickerModalProps = {
  visible: boolean;
  onClose: () => void;
  selectedTime: Date;
  title: string;
  onTimeSelect: (time: Date) => void;
};

export function TimePickerModal({
  visible,
  onClose,
  selectedTime,
  onTimeSelect,
  title,
}: TimePickerModalProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { skin } = theme;
  const plated = isPlated(skin);
  const primaryInk = useSkinInk('primary');
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();

  const h24 = selectedTime.getHours();
  const isPm = h24 >= 12;
  const h12 = h24 % 12 || 12;
  const selectedHourIndex = h12 - 1;
  const selectedMinuteIndex = selectedTime.getMinutes();

  const hours = useMemo(
    () => Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0')),
    []
  );
  const minutes = useMemo(
    () => Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0')),
    []
  );

  const handleHourSelect = (index: number) => {
    const newHour12 = index + 1;
    const newHour24 = (newHour12 % 12) + (isPm ? 12 : 0);
    const newTime = new Date(selectedTime);
    newTime.setHours(newHour24);
    onTimeSelect(newTime);
  };

  const handleMinuteSelect = (index: number) => {
    const newTime = new Date(selectedTime);
    newTime.setMinutes(index);
    onTimeSelect(newTime);
  };

  const handleAmPmToggle = (pm: boolean) => {
    const newTime = new Date(selectedTime);
    const curH12 = newTime.getHours() % 12 || 12;
    newTime.setHours((curH12 % 12) + (pm ? 12 : 0));
    onTimeSelect(newTime);
  };

  const handleNow = () => {
    const now = new Date();
    const newTime = new Date(selectedTime);
    newTime.setHours(now.getHours(), now.getMinutes(), 0, 0);
    onTimeSelect(newTime);
  };

  const displayHour = h12.toString().padStart(2, '0');
  const displayMinute = selectedMinuteIndex.toString().padStart(2, '0');
  const amPmLabel = isPm ? 'PM' : 'AM';
  const clockFontSize = fitFontSize(
    `${displayHour}:${displayMinute}`,
    windowWidth - CLOCK_SIDE_PADDING * 2 - CLOCK_PERIOD_LABEL_ROOM,
    theme.typography.fontSize['8xl']
  );

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={title}
      showHeader={true}
      footer={
        <View className="items-center gap-3">
          <Button
            label={t('timePicker.confirmTime')}
            variant="gradientCta"
            size="md"
            width="full"
            onPress={() => {
              onTimeSelect(selectedTime);
              onClose();
            }}
          />
          <Pressable onPress={onClose} className="py-2">
            <Text
              className="font-semibold"
              style={{
                fontSize: theme.typography.fontSize.xxs,
                color: addOpacityToHex(theme.colors.text.primary, 0.4),
                letterSpacing: 2,
              }}
            >
              {t('timePicker.clearSelection')}
            </Text>
          </Pressable>
        </View>
      }
    >
      <View className="flex-col items-center justify-start gap-8 bg-bg-primary px-5 pb-8 pt-4">
        <View className="items-center gap-2">
          <View className="flex-row items-end">
            <Text
              className="font-bold text-text-primary"
              style={[
                {
                  fontSize: clockFontSize,
                  textShadowColor: theme.colors.background.scrim30,
                  textShadowOffset: { width: 0, height: 2 },
                  textShadowRadius: plated ? 0 : 8,
                  lineHeight: clockFontSize * 1.05,
                },
                displayFont,
              ]}
            >
              {displayHour}:{displayMinute}
            </Text>
            <Text
              className="mb-2 ml-2 font-bold"
              style={{
                fontSize: theme.typography.fontSize['2xl'],
                color: theme.colors.accent.primary,
              }}
            >
              {amPmLabel}
            </Text>
          </View>
          <Text
            className="font-semibold"
            style={{
              fontSize: theme.typography.fontSize.xxs,
              color: addOpacityToHex(theme.colors.text.primary, 0.4),
              letterSpacing: 2,
            }}
          >
            {t('timePicker.selectedStartTime')}
          </Text>
          <Button
            label={t('timePicker.now')}
            onPress={handleNow}
            size="sm"
            variant="secondary"
            width="auto"
          />
        </View>

        <SkinBox
          className="w-full max-w-sm rounded-card px-5 py-5"
          style={{ backgroundColor: theme.colors.background.tint }}
        >
          <View className="mb-3 flex-row justify-around">
            <Text
              className="font-semibold"
              style={{
                fontSize: theme.typography.fontSize.xxs,
                color: addOpacityToHex(theme.colors.text.primary, 0.4),
                letterSpacing: 2,
              }}
            >
              {t('timePicker.hours')}
            </Text>
            <Text
              className="font-semibold"
              style={{
                fontSize: theme.typography.fontSize.xxs,
                color: addOpacityToHex(theme.colors.text.primary, 0.4),
                letterSpacing: 2,
              }}
            >
              {t('timePicker.minutes')}
            </Text>
          </View>

          <View className="flex-row items-center justify-around">
            <View className="flex-row" style={{ width: WHEEL_WIDTH }}>
              <WheelPicker
                items={hours}
                selectedIndex={selectedHourIndex}
                onSelect={handleHourSelect}
                rowHeight={ITEM_HEIGHT}
                visibleRows={VISIBLE_ITEMS}
              />
            </View>

            <View
              className="items-center justify-center"
              style={{ height: ITEM_HEIGHT, width: 20 }}
            >
              <Text
                style={{
                  color: theme.colors.accent.primary,
                  fontSize: 28,
                  fontWeight: '700',
                }}
              >
                :
              </Text>
            </View>

            <View className="flex-row" style={{ width: WHEEL_WIDTH }}>
              <WheelPicker
                items={minutes}
                selectedIndex={selectedMinuteIndex}
                onSelect={handleMinuteSelect}
                rowHeight={ITEM_HEIGHT}
                visibleRows={VISIBLE_ITEMS}
              />
            </View>
          </View>

          <View
            className="mt-5 flex-row overflow-hidden rounded-full p-1"
            style={{ backgroundColor: theme.colors.background.ink10 }}
          >
            <SkinPressable
              tone={!isPm ? 'primary' : 'neutral'}
              onPress={() => handleAmPmToggle(false)}
              className="flex-1 items-center justify-center rounded-full py-3"
              style={!isPm ? { backgroundColor: theme.colors.accent.primary } : undefined}
            >
              <Text
                style={{
                  color: !isPm
                    ? (primaryInk ?? theme.colors.background.primary)
                    : addOpacityToHex(theme.colors.text.primary, 0.5),
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: '700',
                }}
              >
                AM
              </Text>
            </SkinPressable>
            <SkinPressable
              tone={isPm ? 'primary' : 'neutral'}
              onPress={() => handleAmPmToggle(true)}
              className="flex-1 items-center justify-center rounded-full py-3"
              style={isPm ? { backgroundColor: theme.colors.accent.primary } : undefined}
            >
              <Text
                style={{
                  color: isPm
                    ? (primaryInk ?? theme.colors.background.primary)
                    : addOpacityToHex(theme.colors.text.primary, 0.5),
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: '700',
                }}
              >
                PM
              </Text>
            </SkinPressable>
          </View>
        </SkinBox>
      </View>
    </FullScreenModal>
  );
}
