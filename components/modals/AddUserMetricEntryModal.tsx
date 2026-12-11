import { CheckCircle } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { GenericCard } from '@/components/cards/GenericCard';
import { MoodSelectorCard } from '@/components/cards/MoodSelectorCard';
import { PagerView, type PagerViewRef } from '@/components/PagerView/PagerView';
import { Button } from '@/components/theme/Button';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { StepperInput } from '@/components/theme/StepperInput';
import { TextInput } from '@/components/theme/TextInput';
import { UserMetricType } from '@/database/models/UserMetric';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { localCalendarDayDate, localDayStartMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';
import { getCurrentTimezone } from '@/utils/timezone';
import { cmToDisplay, kgToDisplay } from '@/utils/unitConversion';
import { getHeightUnit, getWeightUnit } from '@/utils/units';
import { buildMetricEntryRows, markTouched, type MetricEntryField } from '@/utils/userMetricEntry';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { FullScreenModal } from './FullScreenModal';
import { TimePickerInput } from './TimePickerInput';
import { TimePickerModal } from './TimePickerModal';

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
  const [mood, setMood] = useState(3);
  const [selectedDate, setSelectedDate] = useState(() =>
    localCalendarDayDate(initialDate ?? new Date())
  );
  const [selectedTime, setSelectedTime] = useState(new Date());
  const [note, setNote] = useKeyedState<string>(
    (previous) => (previous === undefined || visible ? '' : previous.value),
    [visible ? units : null]
  );
  const [touched, setTouched] = useKeyedState<readonly MetricEntryField[]>(
    (previous) => (previous === undefined || visible ? [] : previous.value),
    [visible ? units : null]
  );
  const [isDatePickerVisible, setIsDatePickerVisible] = useSubModalVisibility(visible);
  const [isTimePickerVisible, setIsTimePickerVisible] = useSubModalVisibility(visible);
  const [pagerHeight, setPagerHeight] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);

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

  const handleTimeEdit = () => {
    setIsTimePickerVisible(true);
  };

  const handleDateSelect = (date: Date) => {
    setSelectedDate(localCalendarDayDate(date));
  };

  const handleTimeSelect = (time: Date) => {
    setSelectedTime(time);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const rows = buildMetricEntryRows({
        touched,
        draft: {
          weight: values.weight,
          bodyFat: values.body_fat,
          height: values.height,
          mood,
        },
        units,
        date: localDayStartMs(selectedDate),
        timezone: getCurrentTimezone(),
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
        <View className="mb-6">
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
        </View>

        <View
          className="mb-6"
          style={{
            height: theme.borderWidth.thin,
            backgroundColor: theme.colors.background.ink5,
          }}
        />

        <View className="pb-4">
          <View style={{ gap: theme.spacing.gap.base }}>
            <DatePickerInput
              selectedDate={selectedDate}
              onPress={handleDateEdit}
              label={t('bodyMetrics.addEntry.date')}
            />
            <TimePickerInput
              selectedTime={selectedTime}
              onPress={handleTimeEdit}
              label={t('bodyMetrics.addEntry.time')}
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
      onClose={onClose}
      title={t('bodyMetrics.addEntry.title')}
      scrollable={false}
      footer={
        <Button
          label={t('bodyMetrics.addEntry.saveEntry')}
          onPress={handleSave}
          icon={CheckCircle}
          iconPosition="right"
          variant="gradientCta"
          size="md"
          width="full"
          loading={isSaving}
          disabled={isSaving || touched.length === 0}
        />
      }
    >
      <View className="flex-1">
        <KeyboardAwareScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          bottomOffset={16}
        >
          <View
            className="px-4 pt-4"
            style={{
              gap: theme.spacing.gap['2xl'],
              paddingBottom: theme.spacing.padding['3xl'] * 2,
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
                  style={{ position: 'absolute', opacity: 0, pointerEvents: 'none' }}
                  onLayout={(e) => {
                    if (pagerHeight) {
                      return;
                    }

                    const height = e.nativeEvent.layout.height;
                    setPagerHeight(height);
                  }}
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
        </KeyboardAwareScrollView>
      </View>

      <DatePickerModal
        visible={isDatePickerVisible}
        onClose={() => setIsDatePickerVisible(false)}
        selectedDate={selectedDate}
        onDateSelect={handleDateSelect}
      />

      <TimePickerModal
        visible={isTimePickerVisible}
        onClose={() => setIsTimePickerVisible(false)}
        selectedTime={selectedTime}
        title={t('timePicker.selectTime')}
        onTimeSelect={handleTimeSelect}
      />
    </FullScreenModal>
  );
}
