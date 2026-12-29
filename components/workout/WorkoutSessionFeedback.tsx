import { Button } from 'platework/src/components/Button';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SessionFeedbackModal } from '@/components/modals/SessionFeedbackModal';
import { useWorkoutFeedback } from '@/hooks/useWorkoutFeedback';

export function WorkoutSessionFeedback({
  logId,
  initiallyOpen = false,
}: {
  logId: string;
  initiallyOpen?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(initiallyOpen);
  const feedback = useWorkoutFeedback();
  return (
    <>
      <Button
        label={t('sessionFeedback.title')}
        variant="outline"
        size="sm"
        width="full"
        onPress={() => setOpen(true)}
      />
      {open ? (
        <SessionFeedbackModal
          visible
          onClose={() => setOpen(false)}
          error={feedback.error ? t('errors.somethingWentWrong') : undefined}
          onSubmit={async (data) => {
            try {
              await feedback.submitFeedback(logId, data);
              setOpen(false);
            } catch {}
          }}
        />
      ) : null}
    </>
  );
}
