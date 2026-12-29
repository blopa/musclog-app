import { FieldError } from 'platework/src/components/FieldError';
import { FormFooter } from 'platework/src/components/FormFooter';
import { GenericCard } from 'platework/src/components/GenericCard';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { StepperInput } from 'platework/src/components/StepperInput';
import { TextInput } from 'platework/src/components/TextInput';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { BodyMeasureInput } from '@/components/BodyMeasureInput';
import { MoodSelectorCard } from '@/components/cards/MoodSelectorCard';
import { PagerView, type PagerViewRef } from '@/components/PagerView/PagerView';
import { UserMetricType } from '@/database/models/UserMetric';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { type BodyMeasure, bodyRangeText, isPlausibleBodyInput } from '@/utils/bodyLimits';
import { localCalendarDayDate, localDayStartMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { getTimezoneAt } from '@/utils/timezone';
import { cmToDisplay, kgToDisplay } from '@/utils/unitConversion';
import { getHeightUnit, getWeightUnit } from '@/utils/units';
import { buildMetricEntryRows, markTouched, type MetricEntryField } from '@/utils/userMetricEntry';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';

type MetricType = Extract<UserMetricType, 'weight' | 'body_fat' | 'height'>;

type MetricConfig = {
  label: string;
  unit: string;
  step: number;
};

type LatestReadings = {
  weightKg: number | null;
  heightCm: number | null;
  bodyFat: number | null;
};

type AddUserMetricEntryModalProps = {
  visible: boolean;
  onClose: () => void;
  onSave?: () => void;
  initialDate?: Date;
};

const metricToPageIndex: Record<MetricType, number> = {
  weight: 0,
  body_fat: 1,
  height: 2,
};

const toBodyMeasure = (metric: MetricType): BodyMeasure =>
  metric === 'body_fat' ? 'bodyFat' : metric;

const DEFAULT_WEIGHT_KG = 70;
const DEFAULT_HEIGHT_CM = 170;
const DEFAULT_BODY_FAT = 15;
const NO_READINGS: LatestReadings = { weightKg: null, heightCm: null, bodyFat: null };

async function loadLatestReadings(): Promise<LatestReadings> {
  const [weightKg, heightCm, bodyFatMetric] = await Promise.all([
    UserMetricService.getLatestWeightKg(),
    UserMetricService.getLatestHeightCm(),
    UserMetricService.getLatest('body_fat'),
  ]);
  const bodyFat = bodyFatMetric ? (await bodyFatMetric.getDecrypted()).value : null;

  return { weightKg, heightCm, bodyFat };
}

function markInert(node: unknown) {
  if (Platform.OS === 'web' && node) {
    (node as Element).setAttribute('inert', '');
  }
}

export default function AddUserMetricEntryModal({
  visible,
  onClose,
  onSave: onSaveCallback,
  initialDate,
}: AddUserMetricEntryModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { units } = useSettings();
  const pagerRef = useRef<PagerViewRef>(null);
  const [selectedMetric, setSelectedMetric] = useState<MetricType>('weight');
  const [weightDraft, setWeightDraft] = useKeyedState<number | null>(
    (previous) => (previous === undefined || visible ? null : previous.value),
    [visible ? units : null]
  );
  const [bodyFatDraft, setBodyFatDraft] = useKeyedState<number | null>(
    (previous) => (previous === undefined || visible ? null : previous.value),
    [visible ? units : null]
  );
  const [heightDraft, setHeightDraft] = useKeyedState<number | null>(
    (previous) => (previous === undefined || visible ? null : previous.value),
    [visible ? units : null]
  );
  const [latest, setLatest] = useState<LatestReadings>(NO_READINGS);
  const [mood, setMood] = useKeyedState<number>(() => 3, [visible]);
  const [initialDay] = useKeyedState<Date>(
    () => localCalendarDayDate(initialDate ?? new Date()),
    [visible]
  );
  const [selectedDate, setSelectedDate] = useKeyedState<Date>(() => initialDay, [visible]);
  const [note, setNote] = useKeyedState<string>(
    (previous) => (previous === undefined || visible ? '' : previous.value),
    [visible ? units : null]
  );
  const [touched, setTouched] = useKeyedState<readonly MetricEntryField[]>(
    (previous) => (previous === undefined || visible ? [] : previous.value),
    [visible ? units : null]
  );
  const [rejected, setRejected] = useKeyedState<readonly MetricType[]>(
    (previous) => (previous === undefined || visible ? [] : previous.value),
    [visible ? units : null]
  );
  const [submitAttempt, setSubmitAttempt] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? 0 : previous.value),
    [visible ? units : null]
  );
  const [isDatePickerVisible, setIsDatePickerVisible] = useSubModalVisibility(visible);
  const [pagerHeight, setPagerHeight] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isDirty =
    touched.length > 0 || note.length > 0 || selectedDate.getTime() !== initialDay.getTime();
  const discardGuard = useDiscardGuard({ visible, isDirty, onDiscard: onClose });

  const pageIndexToMetric: MetricType[] = ['weight', 'body_fat', 'height'];

  const metricOptions = [
    { label: t('bodyMetrics.metrics.weight'), value: 'weight' },
    { label: t('bodyMetrics.metrics.bodyFat'), value: 'body_fat' },
    { label: t('bodyMetrics.metrics.height'), value: 'height' },
  ];

  const metricConfigs: Record<MetricType, MetricConfig> = {
    weight: {
      label: t('bodyMetrics.addEntry.enterWeight'),
      unit: getWeightUnit(units),
      step: 0.1,
    },
    body_fat: {
      label: t('bodyMetrics.addEntry.enterBodyFat'),
      unit: '%',
      step: 0.1,
    },
    height: {
      label: t('bodyMetrics.addEntry.enterHeight'),
      unit: getHeightUnit(units),
      step: 1,
    },
  };

  const values: Record<MetricType, number> = {
    weight:
      weightDraft ??
      roundToDecimalPlaces(kgToDisplay(latest.weightKg ?? DEFAULT_WEIGHT_KG, units), 1),
    body_fat: bodyFatDraft ?? roundToDecimalPlaces(latest.bodyFat ?? DEFAULT_BODY_FAT, 1),
    height:
      heightDraft ??
      roundToDecimalPlaces(cmToDisplay(latest.heightCm ?? DEFAULT_HEIGHT_CM, units), 1),
  };

  const setters: Record<MetricType, (value: number) => void> = {
    weight: setWeightDraft,
    body_fat: setBodyFatDraft,
    height: setHeightDraft,
  };

  const setMetricValue = (metric: MetricType, value: number) => {
    setTouched((previous) => markTouched(previous, metric));
    setRejected((previous) => previous.filter((item) => item !== metric));
    setters[metric](Math.max(0, roundToDecimalPlaces(value, 1)));
  };

  useEffect(() => {
    if (!visible) {
      return;
    }

    let cancelled = false;
    inBackground(
      loadLatestReadings().then((readings) => {
        if (!cancelled) {
          setLatest(readings);
        }
      }),
      'AddUserMetricEntryModal.latest'
    );

    return () => {
      cancelled = true;
    };
  }, [visible]);

  useEffect(() => {
    const pageIndex = metricToPageIndex[selectedMetric];
    pagerRef.current?.setPage(pageIndex);
  }, [selectedMetric]);

  const handleMetricChange = (value: string) => {
    setSelectedMetric(value as MetricType);
  };

  const handlePageChange = (pageIndex: number) => {
    const newMetric = pageIndexToMetric[pageIndex];
    if (newMetric !== selectedMetric) {
      setSelectedMetric(newMetric);
    }
  };

  const handleDateEdit = () => {
    setIsDatePickerVisible(true);
  };

  const handleDateSelect = (date: Date) => {
    setSelectedDate(localCalendarDayDate(date));
  };

  const handleSave = async () => {
    const wrong = (['weight', 'body_fat', 'height'] as const).filter(
      (metric) =>
        touched.includes(metric) &&
        !isPlausibleBodyInput(toBodyMeasure(metric), values[metric], units)
    );
    if (wrong.length > 0) {
      setRejected(wrong);
      setSubmitAttempt((previous) => previous + 1);
      setSelectedMetric(wrong[0]);
      return;
    }

    setIsSaving(true);
    try {
      const date = localDayStartMs(selectedDate);
      const rows = buildMetricEntryRows({
        touched,
        draft: {
          weight: values.weight,
          bodyFat: values.body_fat,
          height: values.height,
          mood,
        },
        units,
        date,
        timezone: getTimezoneAt(date),
        note,
      });

      await UserMetricService.createMetrics(rows);

      if (onSaveCallback) {
        onSaveCallback();
      }

      onClose();
    } catch (error) {
      handleError(error, 'AddUserMetricEntryModal.handleSave', {
        snackbarMessage: t('bodyMetrics.addEntry.errorSaving'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const renderMetricEntry = (metric: MetricType) => {
    const config = metricConfigs[metric];
    const value = values[metric];

    return (
      <View className="p-6">
        <View className="mb-6 gap-1.5">
          {metric === 'height' && units === 'imperial' ? (
            <BodyMeasureInput
              measure="height"
              label={config.label}
              value={String(value)}
              units="imperial"
              onChange={(next) => {
                const parsed = parseFloat(next);
                if (!Number.isNaN(parsed)) {
                  setMetricValue('height', parsed);
                }
              }}
              submitAttempt={submitAttempt}
            />
          ) : (
            <>
              <StepperInput
                label={config.label}
                value={value}
                unit={config.unit}
                step={config.step}
                variant="portion"
                onChangeValue={(next) => setMetricValue(metric, next)}
                onIncrement={() => setMetricValue(metric, value + config.step)}
                onDecrement={() => setMetricValue(metric, value - config.step)}
              />
              <FieldError
                message={
                  rejected.includes(metric) ? bodyRangeText(t, toBodyMeasure(metric), units) : null
                }
              />
            </>
          )}
        </View>

        <View
          className="mb-6"
          style={{
            height: theme.borderWidth.thin,
            backgroundColor: theme.colors.background.tint,
          }}
        />

        <View className="pb-4">
          <View style={{ gap: theme.spacing.gap.base }}>
            <DatePickerInput
              selectedDate={selectedDate}
              onPress={handleDateEdit}
              label={t('bodyMetrics.addEntry.date')}
            />
          </View>

          <View className="mt-3">
            <TextInput
              label={t('bodyMetrics.addEntry.note')}
              value={note}
              onChangeText={setNote}
              placeholder={t('bodyMetrics.addEntry.notePlaceholder')}
              multiline
              numberOfLines={3}
            />
          </View>
        </View>
      </View>
    );
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={discardGuard.requestClose}
      title={t('bodyMetrics.addEntry.title')}
      footer={
        <FormFooter
          label={t('bodyMetrics.addEntry.saveEntry')}
          onPress={handleSave}
          loading={isSaving}
          disabled={isSaving || touched.length === 0}
        />
      }
    >
      <View
        className="px-4 pt-4"
        style={{
          gap: theme.spacing.gap['2xl'],
        }}
      >
        <SegmentedControl
          options={metricOptions}
          value={selectedMetric}
          onValueChange={handleMetricChange}
          variant="gradient"
        />

        <GenericCard variant="flat">
          <View style={{ overflow: 'hidden' }}>
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                opacity: 0,
                pointerEvents: 'none',
              }}
              onLayout={(e) => setPagerHeight(e.nativeEvent.layout.height)}
              ref={markInert}
              aria-hidden
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {renderMetricEntry(selectedMetric)}
            </View>
            <PagerView
              ref={pagerRef}
              style={{ height: pagerHeight || theme.size['480'] }}
              initialPage={metricToPageIndex[selectedMetric]}
              onPageSelected={(e) => {
                const pageIndex = e.nativeEvent.position;
                handlePageChange(pageIndex);
              }}
              scrollEnabled={true}
              overdrag={false}
            >
              <View key="weight">{renderMetricEntry('weight')}</View>
              <View key="body_fat">{renderMetricEntry('body_fat')}</View>
              <View key="height">{renderMetricEntry('height')}</View>
            </PagerView>
          </View>
        </GenericCard>

        <MoodSelectorCard
          value={mood}
          onChange={(next) => {
            setMood(next);
            setTouched((previous) => markTouched(previous, 'mood'));
          }}
        />
      </View>

      <DatePickerModal
        visible={isDatePickerVisible}
        onClose={() => setIsDatePickerVisible(false)}
        selectedDate={selectedDate}
        onDateSelect={handleDateSelect}
      />
      <DiscardChangesModal {...discardGuard.confirmationProps} />
    </FullScreenModal>
  );
}
