import { useState } from 'react';

import { DatePickerInput } from '@/components/modals/DatePickerInput';
import { DatePickerModal } from '@/components/modals/DatePickerModal';

type VoiceDayFieldProps = {
  day: Date;
  onChange: (day: Date) => void;
};

export function VoiceDayField({ day, onChange }: VoiceDayFieldProps) {
  const [isPickingDay, setIsPickingDay] = useState(false);

  return (
    <>
      <DatePickerInput selectedDate={day} onPress={() => setIsPickingDay(true)} variant="default" />
      <DatePickerModal
        visible={isPickingDay}
        onClose={() => setIsPickingDay(false)}
        selectedDate={day}
        maxDate={new Date()}
        onDateSelect={(date) => {
          onChange(date);
          setIsPickingDay(false);
        }}
      />
    </>
  );
}
