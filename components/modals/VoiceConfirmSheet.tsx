import { Button } from 'platework/src/components/Button';
import { type ReactNode, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { CONFIRM_TITLE_KEYS } from '@/components/modals/voiceConfirmTitles';
import { VoiceDayField } from '@/components/modals/VoiceDayField';
import { localDayStartMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { showSnackbar } from '@/utils/snackbarService';
import { getTimezoneAt } from '@/utils/timezone';
import type { VoiceConfirmAction } from '@/utils/voiceCommand/types';

export type VoiceMetricWhen = { date: number; timezone: string };

type VoiceConfirmSheetProps = {
  kind: VoiceConfirmAction['kind'];
  day: Date;
  write: ((when: VoiceMetricWhen) => Promise<unknown>) | null;
  savedMessage: string;
  saveErrorMessage: string;
  errorContext: string;
  onClose: (saved: boolean) => void;
  children: ReactNode;
};

export function VoiceConfirmSheet({
  kind,
  day: initialDay,
  write,
  savedMessage,
  saveErrorMessage,
  errorContext,
  onClose,
  children,
}: VoiceConfirmSheetProps) {
  const { t } = useTranslation();
  const [day, setDay] = useState(initialDay);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  const save = async () => {
    if (!write || savingRef.current) {
      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    try {
      const date = localDayStartMs(day);
      await write({ date, timezone: getTimezoneAt(date) });
      showSnackbar('success', savedMessage);
      onClose(true);
    } catch (error) {
      handleError(error, errorContext, { snackbarMessage: saveErrorMessage });
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <BottomPopUp
      visible
      onClose={() => onClose(false)}
      title={t(CONFIRM_TITLE_KEYS[kind])}
      footer={
        <Button
          label={t('common.save')}
          variant="accent"
          size="md"
          width="full"
          disabled={!write || isSaving}
          loading={isSaving}
          onPress={() => void save()}
        />
      }
    >
      <View className="gap-4">
        {children}
        <VoiceDayField day={day} onChange={setDay} />
      </View>
    </BottomPopUp>
  );
}
