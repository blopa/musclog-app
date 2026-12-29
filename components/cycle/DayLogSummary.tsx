import { Pencil, Plus } from 'lucide-react-native';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  BLEEDING_LABEL_KEYS,
  ENERGY_LEVEL_LABEL_KEYS,
  type EnergyLevel,
  SEVERITY_LABEL_KEYS,
} from '@/constants/cycle';
import { isMoodValue, MOOD_LABEL_KEYS } from '@/constants/mood';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { cycleSymptomLabel, OBSERVATION_FIELD_LABEL_KEYS } from '@/utils/cycle/preferences';
import type { CycleDayLogDto, ObservationField } from '@/utils/cycle/types';
import { celsiusToDisplay, getTemperatureUnitLabel } from '@/utils/unitConversion';

type DayLogSummaryProps = {
  log: CycleDayLogDto | undefined;
  onEdit: () => void;
  mood?: number;
};

type Fact = {
  key: string;
  value: string;
  label?: string;
};

export function DayLogSummary({ log, onEdit, mood }: DayLogSummaryProps) {
  const { t } = useTranslation();
  const { formatInteger, formatDecimal } = useFormatAppNumber();
  const { units } = useSettings();
  const theme = useTheme();

  const facts: Fact[] = [];
  const add = (key: string, label: string, value: string) => facts.push({ key, label, value });
  if (isMoodValue(mood)) {
    add('mood', t('cycle.personalize.goals.mood'), t(MOOD_LABEL_KEYS[mood]));
  }

  if (log?.bleeding) {
    add('bleeding', t('cycle.flowIntensity'), t(BLEEDING_LABEL_KEYS[log.bleeding]));
  }

  if (log && log.symptoms.length > 0) {
    const names = log.symptoms.map((s) => {
      const name = cycleSymptomLabel(s.key, t);

      return s.severity ? `${name} (${t(SEVERITY_LABEL_KEYS[s.severity])})` : name;
    });
    add('symptoms', t('cycle.symptomsTitle'), names.join(', '));
  } else if (log?.noSymptoms) {
    facts.push({ key: 'symptoms', value: t('cycle.daySheet.noSymptomsLogged') });
  }

  if (log?.pain != null) {
    add('pain', t('cycle.daySheet.pain'), `${formatInteger(log.pain)}/10`);
  }

  if (log?.energy != null) {
    add(
      'energy',
      t('cycle.daySheet.energy'),
      t(ENERGY_LEVEL_LABEL_KEYS[log.energy as EnergyLevel])
    );
  }

  const display = (v: unknown) => {
    if (typeof v === 'boolean') {
      return t(v ? 'common.yes' : 'common.no');
    }

    return typeof v === 'number' ? formatDecimal(v, 2) : String(v);
  };

  for (const [key, value] of Object.entries(log?.observations ?? {})) {
    if (key === 'customLabels' || key === 'health') {
      continue;
    }

    if (key === 'temperatureC' && typeof value === 'number') {
      add(
        key,
        t(OBSERVATION_FIELD_LABEL_KEYS.temperatureC),
        `${formatDecimal(celsiusToDisplay(value, units), 2)} ${getTemperatureUnitLabel(units)}`
      );
    } else if (key === 'custom') {
      for (const [id, v] of Object.entries(value as Record<string, unknown>)) {
        add(`custom-${id}`, log?.observations?.customLabels?.[id] ?? id, display(v));
      }
    } else {
      add(key, t(OBSERVATION_FIELD_LABEL_KEYS[key as ObservationField] ?? key), display(value));
    }
  }

  const note = log?.note;
  const empty = facts.length === 0 && !note;
  const action = t(empty ? 'cycle.daySheet.addDetails' : 'cycle.daySheet.edit');
  const ActionIcon = empty ? Plus : Pencil;
  const spoken = [
    action,
    ...facts.map((fact) => (fact.label ? `${fact.label}: ${fact.value}` : fact.value)),
    note,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <SkinPressable
      onPress={onEdit}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      className="min-h-12 flex-row items-center gap-3 rounded-card border-2 border-ink/5 bg-bg-card px-4 py-3"
    >
      <View className="min-w-0 flex-1 gap-1">
        {empty ? (
          <Text className="text-sm text-text-secondary">{t('cycle.daySheet.nothingLogged')}</Text>
        ) : null}
        {facts.length > 0 ? (
          <View className="flex-row flex-wrap gap-x-4 gap-y-1">
            {facts.map((fact) => (
              <Text key={fact.key} className="shrink text-sm text-text-primary">
                {fact.label ? (
                  <Text className="text-text-secondary">{`${fact.label} `}</Text>
                ) : null}
                <Text className="font-semibold">{fact.value}</Text>
              </Text>
            ))}
          </View>
        ) : null}
        {note ? <Text className="text-sm text-text-secondary">{note}</Text> : null}
      </View>
      <ActionIcon size={theme.iconSize.sm} color={theme.colors.accent.primary} />
    </SkinPressable>
  );
}
