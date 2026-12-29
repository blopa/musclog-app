import { Button } from 'platework/src/components/Button';
import { TimePicker } from 'platework/src/components/TimePicker';
import { addOpacityToHex } from 'platework/theme/color';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

import { FullScreenModal } from './FullScreenModal';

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
  const { t } = useTranslation();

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
      <TimePicker
        value={selectedTime}
        onChange={onTimeSelect}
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
