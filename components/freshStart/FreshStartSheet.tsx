import { Clock } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { PickerButton } from 'platework/src/components/PickerButton';
import { StepperInput } from 'platework/src/components/StepperInput';
import { Switch } from 'platework/src/components/Switch';
import { WeekdayPicker } from 'platework/src/components/WeekdayPicker';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { StruckText } from '@/components/freshStart/StruckText';
import { LoggyPose, useLoggyVisible } from '@/components/LoggyPose';
import { DiscardChangesModal } from '@/components/modals/DiscardChangesModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { TimePickerModal } from '@/components/modals/TimePickerModal';
import { useSnackbar } from '@/context/SnackbarContext';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useFormBaseline } from '@/hooks/useFormBaseline';
import type { UseFreshStartResult } from '@/hooks/useFreshStart';
import { FreshStartNotificationService } from '@/services/FreshStartNotificationService';
import { handleError } from '@/utils/handleError';
import { progressionRules } from '@/utils/rules/progression';
import { getWeekdayLabels, getWeekdayNames } from '@/utils/workout';

const LOGGY_HEIGHT = 96;
const MIN_PER_WEEK = 1;

type FreshStartSheetProps = {
  visible: boolean;
  onClose: () => void;
  freshStart: UseFreshStartResult;
  mode: 'start' | 'edit';
};

type SheetForm = {
  trainingOn: boolean;
  foodOn: boolean;
  perWeek: number;
  foodDays: number;
  weekdays: number[];
  time: string;
  remind: boolean;
};

function clamp(value: number, max: number) {
  return Math.min(max, Math.max(MIN_PER_WEEK, value));
}

function timeToDate(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(hour, minute, 0, 0);

  return date;
}

function dateToTime(date: Date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function seedForm(freshStart: UseFreshStartResult, mode: 'start' | 'edit'): SheetForm {
  const { state, habits, view } = freshStart;
  const rules = progressionRules.freshStart;
  const editing = mode === 'edit';
  const trainingOn = editing ? state.training !== null : view.tracks.includes('training');
  const foodOn = editing ? state.food !== null : view.tracks.includes('food');
  const committedTraining = editing ? state.training : null;
  const committedFood = editing ? state.food : null;

  return {
    trainingOn,
    foodOn,
    perWeek: clamp(
      committedTraining?.perWeek ?? habits?.training.suggestion ?? rules.training.floor,
      rules.training.max
    ),
    foodDays: clamp(
      committedFood?.daysPerWeek ?? habits?.food.suggestion ?? rules.food.floor,
      rules.food.max
    ),
    weekdays: committedTraining ? committedTraining.weekdays : freshStart.usualWeekdays,
    time: committedTraining?.time ?? rules.defaultReminderTime,
    remind: committedTraining?.remind ?? false,
  };
}

export function FreshStartSheet({ visible, onClose, freshStart, mode }: FreshStartSheetProps) {
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const showLoggy = useLoggyVisible();
  const rules = progressionRules.freshStart;
  const [form, setForm] = useKeyedState<SheetForm>(
    () => seedForm(freshStart, mode),
    [visible, mode]
  );
  const [saving, setSaving] = useKeyedState(() => false, [visible, mode]);
  const [permissionDenied, setPermissionDenied] = useKeyedState(() => false, [visible, mode]);
  const [needsDays, setNeedsDays] = useKeyedState(() => false, [visible, mode]);
  const [timeOpen, setTimeOpen] = useState(false);

  const isDirty = useFormBaseline(form, { resetKeys: [visible, mode] });
  const guard = useDiscardGuard({ visible, isDirty, onDiscard: onClose });

  const patch = (next: Partial<SheetForm>) => setForm((previous) => ({ ...previous, ...next }));

  const twoTracks = mode === 'edit' ? false : freshStart.view.tracks.length > 1;
  const trainingVisible =
    mode === 'edit'
      ? freshStart.state.training !== null
      : freshStart.view.tracks.includes('training');
  const foodVisible =
    mode === 'edit' ? freshStart.state.food !== null : freshStart.view.tracks.includes('food');
  const editTwoTracks = mode === 'edit' && trainingVisible && foodVisible;
  const showSwitches = twoTracks || editTwoTracks;
  const trainingIncluded = trainingVisible && (showSwitches ? form.trainingOn : true);
  const foodIncluded = foodVisible && (showSwitches ? form.foodOn : true);

  const timeFormat = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, {
    hour: 'numeric',
    minute: '2-digit',
  });

  const toggleTrack = (track: 'training' | 'food', value: boolean) => {
    if (track === 'training') {
      if (!value && !foodIncluded) {
        return;
      }

      patch({ trainingOn: value });

      return;
    }

    if (!value && !trainingIncluded) {
      return;
    }

    patch({ foodOn: value });
  };

  const toggleDay = (day: number) => {
    const weekdays = form.weekdays.includes(day)
      ? form.weekdays.filter((entry) => entry !== day)
      : [...form.weekdays, day].sort((a, b) => a - b);
    patch(weekdays.length > 0 ? { weekdays } : { weekdays, remind: false });
    if (weekdays.length > 0) {
      setNeedsDays(false);
    }
  };

  const toggleRemind = async (value: boolean) => {
    if (!value) {
      setNeedsDays(false);
      setPermissionDenied(false);
      patch({ remind: false });

      return;
    }

    if (form.weekdays.length === 0) {
      setNeedsDays(true);

      return;
    }

    const granted = await FreshStartNotificationService.ensureReminderPermission();
    if (!granted) {
      setPermissionDenied(true);
      patch({ remind: false });

      return;
    }

    setPermissionDenied(false);
    setNeedsDays(false);
    patch({ remind: true });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await freshStart.join({
        training: trainingIncluded
          ? {
              perWeek: form.perWeek,
              weekdays: form.weekdays,
              time: form.time,
              remind: form.remind && form.weekdays.length > 0,
            }
          : null,
        food: foodIncluded ? { daysPerWeek: form.foodDays } : null,
      });
      onClose();
    } catch (error: unknown) {
      handleError(error, 'freshStartSheet', { showSnackbar: false });
      showSnackbar('error', t('freshStart.sheet.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const history = freshStart.habits?.training;
  const replacedGoal = freshStart.currentWeeklyGoal;

  return (
    <FullScreenModal
      visible={visible}
      onClose={guard.requestClose}
      title={mode === 'edit' ? t('freshStart.card.edit') : t('freshStart.card.open')}
      footer={
        <Button
          label={mode === 'edit' ? t('freshStart.sheet.save') : t('freshStart.sheet.start')}
          variant="accent"
          width="full"
          disabled={saving}
          onPress={() => void handleSave()}
          testID="fresh-start-submit"
        />
      }
    >
      <View className="gap-6 p-4">
        <View className="flex-row flex-wrap items-center gap-3">
          <View className="min-w-0 grow basis-[200px] gap-2">
            <StruckText
              text={t('freshStart.sheet.title')}
              className="text-xl font-bold text-text-primary"
            />
            <Text className="text-sm text-text-secondary">{t('freshStart.sheet.intro')}</Text>
          </View>
          {showLoggy ? <LoggyPose pose="writing" height={LOGGY_HEIGHT} /> : null}
        </View>

        {trainingVisible ? (
          <View className="gap-3" testID="fresh-start-training">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text className="min-w-0 shrink text-base font-semibold text-text-primary">
                {t('freshStart.sheet.trainingTitle')}
              </Text>
              {showSwitches ? (
                <Switch
                  value={form.trainingOn}
                  onValueChange={(value) => toggleTrack('training', value)}
                  accessibilityLabel={t('freshStart.sheet.includeTraining')}
                  testID="fresh-start-include-training"
                />
              ) : null}
            </View>
            {trainingIncluded ? (
              <View className="gap-3">
                <StepperInput
                  label={t('freshStart.sheet.trainingPerWeek')}
                  value={form.perWeek}
                  onIncrement={() =>
                    patch({ perWeek: clamp(form.perWeek + 1, rules.training.max) })
                  }
                  onDecrement={() =>
                    patch({ perWeek: clamp(form.perWeek - 1, rules.training.max) })
                  }
                  onChangeValue={(value) => patch({ perWeek: clamp(value, rules.training.max) })}
                />
                {mode === 'start' && history?.suggestionFromHistory ? (
                  <Text className="text-xs text-text-secondary" testID="fresh-start-from-history">
                    {t('freshStart.sheet.trainingFromHistory', { count: history.suggestion })}
                  </Text>
                ) : null}
                {mode === 'start' && replacedGoal !== null ? (
                  <Text className="text-xs text-text-secondary" testID="fresh-start-replaces">
                    {t('freshStart.sheet.trainingReplaces', { count: replacedGoal })}
                  </Text>
                ) : null}
                <View className="gap-2">
                  <Text className="text-xs font-semibold text-text-secondary">
                    {t('freshStart.sheet.trainingDays')}
                  </Text>
                  <WeekdayPicker
                    days={getWeekdayLabels()}
                    dayNames={getWeekdayNames()}
                    selectedDays={form.weekdays}
                    onToggleDay={toggleDay}
                  />
                </View>
                {Platform.OS !== 'web' ? (
                  <View className="gap-3">
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <View className="min-w-0 grow basis-[200px] gap-0.5">
                        <Text className="text-sm font-semibold text-text-primary">
                          {t('freshStart.sheet.remind')}
                        </Text>
                        <Text className="text-xs text-text-secondary">
                          {t('freshStart.sheet.remindHint')}
                        </Text>
                      </View>
                      <Switch
                        value={form.remind}
                        onValueChange={(value) => void toggleRemind(value)}
                        accessibilityLabel={t('freshStart.sheet.remind')}
                        testID="fresh-start-remind"
                      />
                    </View>
                    {needsDays ? (
                      <Text className="text-xs text-status-warning" testID="fresh-start-needs-days">
                        {t('freshStart.sheet.remindNeedsDays')}
                      </Text>
                    ) : null}
                    {permissionDenied ? (
                      <Text className="text-xs text-status-warning" testID="fresh-start-denied">
                        {t('freshStart.sheet.permissionDenied')}
                      </Text>
                    ) : null}
                    {form.remind ? (
                      <View className="gap-2">
                        <Text className="text-xs font-semibold text-text-secondary">
                          {t('freshStart.sheet.remindTime')}
                        </Text>
                        <PickerButton
                          label={timeFormat.format(timeToDate(form.time))}
                          icon={<Clock size={18} />}
                          onPress={() => setTimeOpen(true)}
                          testID="fresh-start-time"
                        />
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {foodVisible ? (
          <View className="gap-3" testID="fresh-start-food">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text className="min-w-0 shrink text-base font-semibold text-text-primary">
                {t('freshStart.sheet.foodTitle')}
              </Text>
              {showSwitches ? (
                <Switch
                  value={form.foodOn}
                  onValueChange={(value) => toggleTrack('food', value)}
                  accessibilityLabel={t('freshStart.sheet.includeFood')}
                  testID="fresh-start-include-food"
                />
              ) : null}
            </View>
            {foodIncluded ? (
              <StepperInput
                label={t('freshStart.sheet.foodPerWeek')}
                value={form.foodDays}
                onIncrement={() => patch({ foodDays: clamp(form.foodDays + 1, rules.food.max) })}
                onDecrement={() => patch({ foodDays: clamp(form.foodDays - 1, rules.food.max) })}
                onChangeValue={(value) => patch({ foodDays: clamp(value, rules.food.max) })}
              />
            ) : null}
          </View>
        ) : null}
      </View>
      <TimePickerModal
        visible={timeOpen}
        title={t('freshStart.sheet.remindTime')}
        selectedTime={timeToDate(form.time)}
        onClose={() => setTimeOpen(false)}
        onTimeSelect={(date) => {
          setTimeOpen(false);
          patch({ time: dateToTime(date) });
        }}
      />
      <DiscardChangesModal {...guard.confirmationProps} />
    </FullScreenModal>
  );
}
