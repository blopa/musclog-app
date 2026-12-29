import { Button } from 'platework/src/components/Button';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinBox, SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { fitFontSize } from 'platework/src/utils/fitText';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScrollViewInstance } from 'react-native';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';
import { isPlated } from '@/utils/skin';

import { FullScreenModal } from './FullScreenModal';

const ITEM_HEIGHT = 52;
const VISIBLE_ITEMS = 5;
const PICKER_VIEW_HEIGHT = VISIBLE_ITEMS * ITEM_HEIGHT;
const PADDING_TOP = Math.floor((VISIBLE_ITEMS - 1) / 2) * ITEM_HEIGHT;
const CLOCK_SIDE_PADDING = 20;
const CLOCK_PERIOD_LABEL_ROOM = 56;

type TimePickerModalProps = {
  visible: boolean;
  onClose: () => void;
  selectedTime: Date;
  title: string;
  onTimeSelect: (time: Date) => void;
};

function getOpacityForDistance(distance: number): number {
  if (distance === 0) {
    return 1;
  }

  if (distance === 1) {
    return 0.55;
  }

  if (distance === 2) {
    return 0.3;
  }

  return 0.15;
}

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
  const hoursScrollRef = useRef<ScrollViewInstance>(null);
  const minutesScrollRef = useRef<ScrollViewInstance>(null);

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

  const scrollToHour = useCallback((index: number, animated = true) => {
    const y = Math.max(
      0,
      PADDING_TOP + index * ITEM_HEIGHT - (PICKER_VIEW_HEIGHT - ITEM_HEIGHT) / 2
    );
    hoursScrollRef.current?.scrollTo({ y, animated });
  }, []);

  const scrollToMinute = useCallback((index: number, animated = true) => {
    const y = Math.max(
      0,
      PADDING_TOP + index * ITEM_HEIGHT - (PICKER_VIEW_HEIGHT - ITEM_HEIGHT) / 2
    );
    minutesScrollRef.current?.scrollTo({ y, animated });
  }, []);

  const getCenteredIndex = useCallback((contentOffsetY: number) => {
    const centerY = contentOffsetY + PICKER_VIEW_HEIGHT / 2;
    return Math.round((centerY - PADDING_TOP - ITEM_HEIGHT / 2) / ITEM_HEIGHT);
  }, []);

  const handleHoursScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const index = Math.max(0, Math.min(11, getCenteredIndex(e.nativeEvent.contentOffset.y)));
      const newHour12 = index + 1;
      const newHour24 = (newHour12 % 12) + (isPm ? 12 : 0);
      const newTime = new Date(selectedTime);
      if (newTime.getHours() !== newHour24) {
        newTime.setHours(newHour24);
        onTimeSelect(newTime);
      }
    },
    [selectedTime, onTimeSelect, getCenteredIndex, isPm]
  );

  const handleMinutesScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const index = Math.max(0, Math.min(59, getCenteredIndex(e.nativeEvent.contentOffset.y)));
      const newTime = new Date(selectedTime);
      if (newTime.getMinutes() !== index) {
        newTime.setMinutes(index);
        onTimeSelect(newTime);
      }
    },
    [selectedTime, onTimeSelect, getCenteredIndex]
  );

  const snapHours = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const index = Math.max(0, Math.min(11, getCenteredIndex(e.nativeEvent.contentOffset.y)));
      scrollToHour(index, true);
    },
    [getCenteredIndex, scrollToHour]
  );

  const snapMinutes = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const index = Math.max(0, Math.min(59, getCenteredIndex(e.nativeEvent.contentOffset.y)));
      scrollToMinute(index, true);
    },
    [getCenteredIndex, scrollToMinute]
  );

  useEffect(() => {
    if (!visible) {
      return;
    }

    const id = setTimeout(() => {
      scrollToHour(selectedHourIndex, false);
      scrollToMinute(selectedMinuteIndex, false);
    }, 100);
    return () => clearTimeout(id);
  }, [visible, selectedHourIndex, selectedMinuteIndex, scrollToHour, scrollToMinute]);

  const handleHourPress = (hour: string) => {
    const index = parseInt(hour, 10) - 1;
    scrollToHour(index, true);
    const newHour12 = index + 1;
    const newHour24 = (newHour12 % 12) + (isPm ? 12 : 0);
    const newTime = new Date(selectedTime);
    newTime.setHours(newHour24);
    onTimeSelect(newTime);
  };

  const handleMinutePress = (minute: string) => {
    const index = parseInt(minute, 10);
    scrollToMinute(index, true);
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

          <View className="relative" style={{ height: PICKER_VIEW_HEIGHT }}>
            <View
              className="absolute left-0 right-0 rounded-control"
              style={{
                top: PICKER_VIEW_HEIGHT / 2 - ITEM_HEIGHT / 2,
                height: ITEM_HEIGHT,
                backgroundColor: theme.colors.background.ink10,
                ...(plated
                  ? {
                      borderColor: skin.tones.yellow.fill,
                      borderWidth: skin.outline.regular,
                      borderRadius: theme.borderRadius.tag,
                    }
                  : null),
              }}
              pointerEvents="none"
            />

            <View className="z-10 h-full w-full flex-row items-center justify-around">
              <ScrollView
                ref={hoursScrollRef}
                style={{ height: PICKER_VIEW_HEIGHT, width: 80 }}
                contentContainerStyle={{
                  paddingTop: PADDING_TOP,
                  paddingBottom: PADDING_TOP,
                }}
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
                onScroll={handleHoursScroll}
                onMomentumScrollEnd={snapHours}
                onScrollEndDrag={snapHours}
                nestedScrollEnabled
              >
                {hours.map((hour, i) => {
                  const distance = Math.abs(i - selectedHourIndex);
                  const opacity = getOpacityForDistance(distance);
                  const isSelected = distance === 0;
                  return (
                    <Pressable
                      key={hour}
                      onPress={() => handleHourPress(hour)}
                      className="items-center justify-center"
                      style={{ height: ITEM_HEIGHT }}
                    >
                      <Text
                        style={{
                          color: addOpacityToHex(theme.colors.text.primary, opacity),
                          fontSize: isSelected ? 36 : 24,
                          fontWeight: isSelected ? '700' : '400',
                        }}
                      >
                        {hour}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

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

              <ScrollView
                ref={minutesScrollRef}
                style={{ height: PICKER_VIEW_HEIGHT, width: 80 }}
                contentContainerStyle={{
                  paddingTop: PADDING_TOP,
                  paddingBottom: PADDING_TOP,
                }}
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
                onScroll={handleMinutesScroll}
                onMomentumScrollEnd={snapMinutes}
                onScrollEndDrag={snapMinutes}
                nestedScrollEnabled
              >
                {minutes.map((minute, i) => {
                  const distance = Math.abs(i - selectedMinuteIndex);
                  const opacity = getOpacityForDistance(distance);
                  const isSelected = distance === 0;
                  return (
                    <Pressable
                      key={minute}
                      onPress={() => handleMinutePress(minute)}
                      className="items-center justify-center"
                      style={{ height: ITEM_HEIGHT }}
                    >
                      <Text
                        style={{
                          color: addOpacityToHex(theme.colors.text.primary, opacity),
                          fontSize: isSelected ? 36 : 24,
                          fontWeight: isSelected ? '700' : '400',
                        }}
                      >
                        {minute}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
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
