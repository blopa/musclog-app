import { Button } from 'platework/src/components/Button';
import { TimePicker } from 'platework/src/components/TimePicker';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

import { FullScreenModal } from './FullScreenModal';

type TimePickerModalProps = {
  onClose: () => void;
  onTimeSelect: (time: Date) => void;
  selectedTime: Date;
  title: string;
  visible: boolean;
};

export function TimePickerModal({
  visible,
  onClose,
  selectedTime,
  onTimeSelect,
  title,
}: TimePickerModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const timeKey = [visible ? selectedTime : null];
  const [draft, setDraft] = useKeyedState<Date>(
    (previous) => (previous === undefined || visible ? selectedTime : previous.value),
    timeKey
  );
  const [pickerKey] = useKeyedState<number>(
    (previous) => (previous === undefined ? 0 : previous.value + (visible ? 1 : 0)),
    timeKey
  );

  const handleConfirm = useCallback(() => {
    const time = new Date(draft);
    time.setSeconds(0, 0);
    onTimeSelect(time);
    onClose();
  }, [draft, onTimeSelect, onClose]);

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
                color: theme.colors.text.secondary,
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
      <TimePicker
        key={pickerKey}
        value={draft}
        onChange={setDraft}
        labels={{
          caption: t('timePicker.selectedStartTime'),
          now: t('timePicker.now'),
          hours: t('timePicker.hours'),
          minutes: t('timePicker.minutes'),
          am: t('timePicker.am'),
          pm: t('timePicker.pm'),
        }}
      />
    </FullScreenModal>
  );
}
