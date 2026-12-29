import { Button } from 'platework/src/components/Button';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { WheelPicker } from 'platework/src/components/WheelPicker';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

import { FullScreenModal } from './FullScreenModal';

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

type TimePickerModalProps = {
  onClose: () => void;
  onTimeSelect: (time: Date) => void;
  selectedTime: Date;
  title: string;
  visible: boolean;
};

function toHour12(d: Date): number {
  return d.getHours() % 12 || 12;
}

function toPeriod(d: Date): 'AM' | 'PM' {
  return d.getHours() >= 12 ? 'PM' : 'AM';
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
  const { t } = useTranslation();

  const timeKey = [visible ? selectedTime : null];
  const [hourIndex, setHourIndex] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? toHour12(selectedTime) - 1 : previous.value),
    timeKey
  );
  const [minuteIndex, setMinuteIndex] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? selectedTime.getMinutes() : previous.value),
    timeKey
  );
  const [amPm, setAmPm] = useKeyedState<'AM' | 'PM'>(
    (previous) => (previous === undefined || visible ? toPeriod(selectedTime) : previous.value),
    timeKey
  );
  const [pickerKey] = useKeyedState<number>(
    (previous) => (previous === undefined ? 0 : previous.value + (visible ? 1 : 0)),
    timeKey
  );

  const displayHour = String(hourIndex + 1).padStart(2, '0');
  const displayMinute = String(minuteIndex).padStart(2, '0');

  const buildDate = useCallback(
    (hIdx: number, mIdx: number, period: 'AM' | 'PM'): Date => {
      const h12 = hIdx + 1;
      const h24 = (h12 % 12) + (period === 'PM' ? 12 : 0);
      const d = new Date(selectedTime);
      d.setHours(h24, mIdx, 0, 0);
      return d;
    },
    [selectedTime]
  );

  const handleConfirm = useCallback(() => {
    onTimeSelect(buildDate(hourIndex, minuteIndex, amPm));
    onClose();
  }, [hourIndex, minuteIndex, amPm, buildDate, onTimeSelect, onClose]);

  const handleNow = () => {
    const now = new Date();
    setHourIndex(toHour12(now) - 1);
    setMinuteIndex(now.getMinutes());
    setAmPm(toPeriod(now));
  };

  const accentColor = theme.colors.accent.primary;
  const cardBg = theme.colors.background.card;
  const textPrimary = theme.colors.text.primary;
  const textMuted = theme.colors.text.secondary;
  const toggleBg = theme.colors.background.cardElevated;

  return (
    <FullScreenModal
      footer={
        <View className="w-full items-center gap-4">
          <Button
            label={t('timePicker.confirmTime')}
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
              {t('timePicker.clearSelection')}
            </Text>
          </Pressable>
        </View>
      }
      onClose={onClose}
      showHeader
      title={title}
      visible={visible}
    >
      <View className="items-center px-5 pt-8">
        <View className="mb-5 items-center">
          <View className="flex-row items-end">
            <Text
              style={[
                {
                  color: textPrimary,
                  fontSize: 80,
                  fontWeight: isPlated(theme.skin) ? '800' : '300',
                  letterSpacing: -2,
                  lineHeight: 88,
                },
                displayFont,
              ]}
            >
              {displayHour}:{displayMinute}
            </Text>
            <Text
              style={{
                color: accentColor,
                fontSize: 26,
                fontWeight: '700',
                lineHeight: 36,
                marginBottom: 10,
                marginLeft: 6,
              }}
            >
              {amPm}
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
            {t('timePicker.selectedStartTime')}
          </Text>
          <View className="mt-3">
            <Button
              label={t('timePicker.now')}
              onPress={handleNow}
              size="sm"
              variant="secondary"
              width="auto"
            />
          </View>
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
              {t('timePicker.hours')}
            </Text>
            <View style={{ width: 36 }} />
            <Text
              className="flex-1 text-center"
              style={{
                color: textMuted,
                fontSize: 10,
                fontWeight: '600',
              }}
            >
              {t('timePicker.minutes')}
            </Text>
          </View>

          <View className="flex-row items-center px-4 pb-2">
            <WheelPicker
              key={`hours-${pickerKey}`}
              selectedIndex={hourIndex}
              items={HOURS}
              onSelect={setHourIndex}
            />
            <Text
              style={{
                color: accentColor,
                fontSize: 30,
                fontWeight: '700',
                textAlign: 'center',
                width: 36,
              }}
            >
              :
            </Text>
            <WheelPicker
              key={`minutes-${pickerKey}`}
              selectedIndex={minuteIndex}
              items={MINUTES}
              onSelect={setMinuteIndex}
            />
          </View>

          {isPlated(theme.skin) ? (
            <View className="mx-4 mb-5">
              <SegmentedControl
                variant="pill"
                fullWidth
                options={[
                  { value: 'AM', label: t('timePicker.am') },
                  { value: 'PM', label: t('timePicker.pm') },
                ]}
                value={amPm}
                onValueChange={(period) => setAmPm(period === 'PM' ? 'PM' : 'AM')}
              />
            </View>
          ) : (
            <View
              className="mx-4 mb-5 flex-row overflow-hidden"
              style={{ backgroundColor: toggleBg, borderRadius: 9999 }}
            >
              {(['AM', 'PM'] as const).map((period) => {
                const isActive = amPm === period;
                const periodLabel = period === 'AM' ? t('timePicker.am') : t('timePicker.pm');
                return (
                  <Pressable key={period} onPress={() => setAmPm(period)} style={{ flex: 1 }}>
                    {isActive ? (
                      <View
                        style={{
                          alignItems: 'center',
                          backgroundColor: theme.colors.accent.primary,
                          borderRadius: 9999,
                          height: 44,
                          justifyContent: 'center',
                        }}
                      >
                        <Text
                          style={{
                            color: theme.colors.text.onAccent,
                            fontSize: 15,
                            fontWeight: '700',
                          }}
                        >
                          {periodLabel}
                        </Text>
                      </View>
                    ) : (
                      <View style={{ alignItems: 'center', height: 44, justifyContent: 'center' }}>
                        <Text style={{ color: textMuted, fontSize: 15, fontWeight: '600' }}>
                          {periodLabel}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </SkinBox>
      </View>
    </FullScreenModal>
  );
}
