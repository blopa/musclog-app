import { Chip } from 'platework/src/components/Chip';
import { ChipScroller } from 'platework/src/components/ChipScroller';
import { TextInput } from 'platework/src/components/TextInput';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useSettings } from '@/hooks/useSettings';
import type { ObservationDraft } from '@/utils/cycle/observationDraft';
import { OBSERVATION_FIELD_LABEL_KEYS } from '@/utils/cycle/preferences';
import type { CycleConfig } from '@/utils/cycle/types';
import { getTemperatureUnitLabel } from '@/utils/unitConversion';

const PILL_ANSWER_KEYS = {
  taken: 'cycle.daySheet.pill.taken',
  skipped: 'cycle.daySheet.pill.skipped',
} as const;

export function CycleObservationInputs({
  config,
  value,
  onChange,
}: {
  config: CycleConfig;
  value: ObservationDraft;
  onChange: (value: ObservationDraft) => void;
}) {
  const { t } = useTranslation();
  const { units } = useSettings();
  const fields = [
    ...(config.enabledFields ?? []).map((key) => {
      let kind = 'text';
      if (['sex', 'leakage', 'clots'].includes(key)) {
        kind = 'toggle';
      } else if (['temperatureC', 'sleepHours', 'impact'].includes(key)) {
        kind = 'number';
      }

      const label =
        key === 'temperatureC'
          ? `${t(OBSERVATION_FIELD_LABEL_KEYS[key])} (${getTemperatureUnitLabel(units)})`
          : t(OBSERVATION_FIELD_LABEL_KEYS[key]);

      return { key, label, kind };
    }),
    ...(config.customFields ?? []).map((field) => ({
      key: `custom:${field.id}`,
      label: field.label,
      kind: field.kind,
    })),
  ];
  const renderInput = ({ key, label, kind }: (typeof fields)[number]) => {
    if (key === 'impact') {
      return (
        <View key={key} className="gap-2">
          <Text className="text-sm font-semibold text-text-primary">{label}</Text>
          <ChipScroller>
            {[0, 1, 2, 3].map((n) => (
              <Chip
                key={n}
                label={t(`cycle.complete.impact.${n}`)}
                selected={value[key] === String(n)}
                onPress={() =>
                  onChange({ ...value, [key]: value[key] === String(n) ? '' : String(n) })
                }
              />
            ))}
          </ChipScroller>
        </View>
      );
    }

    if (key === 'lhTest' || key === 'pregnancyTest') {
      return (
        <View key={key} className="gap-2">
          <Text className="text-sm font-semibold text-text-primary">{label}</Text>
          <ChipScroller>
            {['negative', 'positive', 'unclear'].map((choice) => (
              <Chip
                key={choice}
                label={t(`cycle.complete.tests.${choice}`)}
                selected={value[key] === choice}
                onPress={() => onChange({ ...value, [key]: value[key] === choice ? '' : choice })}
              />
            ))}
          </ChipScroller>
        </View>
      );
    }

    if (kind === 'toggle') {
      return (
        <View key={key} className="gap-2">
          <Text className="text-sm font-semibold text-text-primary">{label}</Text>
          <ChipScroller>
            {[true, false].map((choice) => (
              <Chip
                key={String(choice)}
                label={t(choice ? 'common.yes' : 'common.no')}
                selected={value[key] === choice}
                onPress={() => onChange({ ...value, [key]: value[key] === choice ? '' : choice })}
              />
            ))}
          </ChipScroller>
        </View>
      );
    }

    return (
      <TextInput
        key={key}
        label={label}
        value={String(value[key] ?? '')}
        inputMode={kind === 'number' || kind === 'rating' ? 'decimal' : 'text'}
        onChangeText={(text) => onChange({ ...value, [key]: text })}
      />
    );
  };

  return (
    <View className="gap-4">
      {value.pill ? (
        <View className="gap-2">
          <Text className="text-sm font-semibold text-text-primary">
            {t('cycle.daySheet.pill.label')}
          </Text>
          <ChipScroller>
            {(['taken', 'skipped'] as const).map((choice) => (
              <Chip
                key={choice}
                label={t(PILL_ANSWER_KEYS[choice])}
                selected={value.pill === choice}
                onPress={() => onChange({ ...value, pill: value.pill === choice ? '' : choice })}
              />
            ))}
          </ChipScroller>
        </View>
      ) : null}
      {fields.map(renderInput)}
      {fields.length ? (
        <Text className="text-xs text-text-secondary">
          {t('cycle.personalize.observationsHint')}
        </Text>
      ) : null}
    </View>
  );
}
