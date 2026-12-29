import { FieldError } from 'platework/src/components/FieldError';
import { NumericTextField } from 'platework/src/components/NumericTextField';
import {
  getDecimalSeparator,
  parseStrictLocalizedNumber,
} from 'platework/src/utils/localizedDecimalInput';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { VoiceConfirmSheet, type VoiceMetricWhen } from '@/components/modals/VoiceConfirmSheet';
import type { VoiceConfirmAction } from '@/utils/voiceCommand/types';

type VoiceNumberSheetProps = {
  kind: VoiceConfirmAction['kind'];
  day: Date;
  initial: number | null;
  fractionDigits: number;
  max?: number;
  isAllowed?: (value: number) => boolean;
  problemText?: string;
  fieldLabel: string;
  unitLabel: string;
  savedMessage: string;
  saveErrorMessage: string;
  errorContext: string;
  save: (value: number, when: VoiceMetricWhen) => Promise<unknown>;
  onClose: (saved: boolean) => void;
};

export function VoiceNumberSheet({
  kind,
  day,
  initial,
  fractionDigits,
  max,
  isAllowed,
  problemText,
  fieldLabel,
  unitLabel,
  savedMessage,
  saveErrorMessage,
  errorContext,
  save,
  onClose,
}: VoiceNumberSheetProps) {
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const separator = getDecimalSeparator(locale);
  const [draft, setDraft] = useState(() =>
    initial === null
      ? ''
      : new Intl.NumberFormat(locale, {
          useGrouping: false,
          maximumFractionDigits: fractionDigits,
        }).format(initial)
  );
  const parsed = parseStrictLocalizedNumber(draft, separator);
  const value =
    parsed !== null &&
    parsed > 0 &&
    (max === undefined || parsed <= max) &&
    (isAllowed === undefined || isAllowed(parsed))
      ? parsed
      : null;

  const isInvalid = draft !== '' && value === null;

  return (
    <VoiceConfirmSheet
      kind={kind}
      day={day}
      write={value === null ? null : (when) => save(value, when)}
      savedMessage={savedMessage}
      saveErrorMessage={saveErrorMessage}
      errorContext={errorContext}
      onClose={onClose}
    >
      <View className="flex-row items-center gap-3">
        <View className="min-w-0 flex-1">
          <NumericTextField
            size="hero"
            value={draft}
            onChangeText={setDraft}
            accessibilityLabel={fieldLabel}
            placeholder={fieldLabel}
            invalid={isInvalid}
            surface
          />
        </View>
        <Text className="shrink-0 text-xl font-semibold text-text-secondary">{unitLabel}</Text>
      </View>
      <FieldError message={isInvalid ? problemText : null} />
    </VoiceConfirmSheet>
  );
}
