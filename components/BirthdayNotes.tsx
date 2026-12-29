import { TextButton } from 'platework/src/components/TextButton';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { isUnderMinimumAppAge, MINIMUM_APP_AGE } from '@/utils/ageGate';

type BirthdayNotesProps = {
  birthday: Date | null;
  onClear: () => void;
};

export function BirthdayNotes({ birthday, onClear }: BirthdayNotesProps) {
  const { t } = useTranslation();

  if (!birthday) {
    return null;
  }

  return (
    <>
      {isUnderMinimumAppAge(birthday) ? (
        <Text accessibilityRole="alert" className="text-sm text-status-warning">
          {t('common.ageGate.minimumApp', { age: MINIMUM_APP_AGE })}
        </Text>
      ) : null}
      <TextButton label={t('common.clear')} tone="muted" onPress={onClear} />
    </>
  );
}
