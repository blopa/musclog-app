import { Button } from 'platework/src/components/Button';
import { Chip } from 'platework/src/components/Chip';
import { ChipScroller } from 'platework/src/components/ChipScroller';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useMenstrualCycle } from '@/hooks/useMenstrualCycle';
import { addCalendarDays } from '@/utils/cycle/dates';
import {
  selectedCycleSharing,
  SHARING_FIELDS,
  type SharingField,
} from '@/utils/cycle/selectedSharing';
import { shareTextFile } from '@/utils/file';
import { timestampSlug } from '@/utils/timestampSlug';

export function CycleSharingSettings() {
  const { t } = useTranslation();
  const { dayLogs, today, moods, moodsLoading: isLoading, moodsError: error } = useMenstrualCycle();
  const { formatInteger } = useFormatAppNumber();
  const [fields, setFields] = useState<SharingField[]>([]);
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <View className="gap-3">
      <Text className="text-base font-semibold text-text-primary">
        {t('cycle.complete.sharing')}
      </Text>
      <Text className="text-sm text-text-secondary">{t('cycle.complete.sharingHint')}</Text>
      <View className="flex-row flex-wrap gap-2">
        {SHARING_FIELDS.map((field) => (
          <Chip
            key={field}
            disabled={busy}
            role="checkbox"
            label={t(`cycle.complete.metrics.${field}`)}
            selected={fields.includes(field)}
            onPress={() =>
              setFields(
                fields.includes(field) ? fields.filter((f) => f !== field) : [...fields, field]
              )
            }
          />
        ))}
      </View>
      <ChipScroller>
        {[30, 90, 365].map((n) => (
          <Chip
            key={n}
            disabled={busy}
            label={t('cycle.complete.lastDays', { days: formatInteger(n) })}
            selected={days === n}
            onPress={() => setDays(n)}
          />
        ))}
      </ChipScroller>
      <Button
        label={t('cycle.complete.shareSelected')}
        disabled={!fields.length || busy || isLoading || error}
        loading={busy}
        onPress={() => {
          setBusy(true);
          setFailed(false);
          void Promise.resolve()
            .then(() =>
              shareTextFile(
                `${timestampSlug()}-cycle-selected.json`,
                selectedCycleSharing(dayLogs, moods, fields, addCalendarDays(today, -days), today),
                'application/json'
              )
            )
            .catch(() => setFailed(true))
            .finally(() => setBusy(false));
        }}
      />
      {failed ? (
        <Text className="text-sm text-text-secondary">{t('errors.somethingWentWrong')}</Text>
      ) : null}
    </View>
  );
}
