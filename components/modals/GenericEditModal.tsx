import { ChevronDown, Circle } from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { SkinBox, SkinPressable } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { FieldError } from '@/components/theme/FieldError';
import { FormFooter } from '@/components/theme/FormFooter';
import { IconPicker } from '@/components/theme/IconPicker';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { StepperInput } from '@/components/theme/StepperInput';
import { TextInput } from '@/components/theme/TextInput';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { localDayStartMs } from '@/utils/calendarDate';
import { isFormDirty } from '@/utils/formDirty';
import { handleError } from '@/utils/handleError';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';
import type {
  BooleanFieldConfig,
  EditFieldConfig,
  EditFormValues,
  GenericEditModalProps,
  NumberFieldConfig,
  SelectFieldConfig,
  TextFieldConfig,
} from './GenericEditModal/types';

// TODO: improve Meals modal so it's possible to add/remove foods from it, maybe use the existing modal
// TODO: improve the edit workout template so, well, maybe use the existing modal
export function GenericEditModal({
  visible,
  onClose,
  title,
  fields,
  initialValues,
  onSave,
  isLoading = false,
  loadError,
  submitLabel,
  hint,
}: GenericEditModalProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const [formValues, setFormValues] = useKeyedState<EditFormValues>(
    (previous) => (previous === undefined || visible ? initialValues : previous.value),
    [visible ? initialValues : null]
  );
  const guard = useDiscardGuard({
    visible,
    isDirty: isFormDirty(formValues, initialValues),
    onDiscard: onClose,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useSubModalState<Record<string, string>>(visible, {});
  const [datePickerVisible, setDatePickerVisible] = useSubModalVisibility(visible);
  const [currentDateFieldKey, setCurrentDateFieldKey] = useState<string | null>(null);
  const [selectMenuVisible, setSelectMenuVisible] = useSubModalVisibility(visible);
  const [currentSelectFieldKey, setCurrentSelectFieldKey] = useState<string | null>(null);

  const handleFieldChange = (key: string, value: any) => {
    setFormValues((prev) => ({
      ...prev,
      [key]: value,
    }));
    setFieldErrors((prev) => {
      if (!(key in prev)) {
        return prev;
      }

      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const isNutritionGoalForm =
    fields.some((field) => field.key === 'isDynamic') &&
    fields.some((field) => field.key === 'eatingPhase');

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    for (const field of fields) {
      const error = field.validate?.(formValues[field.key]);
      if (error) {
        errors[field.key] = t(error);
      }
    }

    if (isNutritionGoalForm && formValues.isDynamic) {
      const targetWeight = formValues.targetWeight;
      const hasTargetWeight =
        typeof targetWeight === 'number' ? targetWeight > 0 : targetWeight != null;
      const hasTargetDate = formValues.targetDate != null;

      if (!hasTargetWeight || !hasTargetDate) {
        const message = t('nutritionGoals.dynamicRequiredFields');
        if (!hasTargetWeight) {
          errors.targetWeight = message;
        }

        if (!hasTargetDate) {
          errors.targetDate = message;
        }
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }

    setIsSaving(true);
    try {
      await onSave(formValues);
      onClose();
    } catch (error) {
      handleError(error, 'GenericEditModal.handleSave', {
        snackbarMessage: error instanceof Error ? error.message : t('common.saveError'),
        snackbarOptions: { subtitle: t('common.saveErrorSubtitle') },
      });
    } finally {
      setIsSaving(false);
    }
  };

  const createBottomMenuItems = (
    options: { value: string | number; label: string }[],
    onSelect: (value: string | number) => void
  ): BottomPopUpMenuItem[] => {
    return options.map((option, index) => {
      const colorSchemes = [
        { bg: theme.colors.accent.primary10, color: theme.colors.accent.primary },
        { bg: theme.colors.status.info10, color: theme.colors.status.info },
        { bg: theme.colors.status.success20, color: theme.colors.status.success },
        { bg: theme.colors.status.warning10, color: theme.colors.status.warning },
        { bg: theme.colors.status.purple10, color: theme.colors.status.purple },
      ];
      const colorScheme = colorSchemes[index % colorSchemes.length];

      const descriptionKey = option.label.replace(/\.([^.]+)$/, '.descriptions.$1');
      const title = t(option.label, option.label);
      const description = i18n.exists(descriptionKey) ? t(descriptionKey) : title;

      return {
        icon: Circle,
        iconColor: colorScheme.color,
        title,
        description,
        onPress: () => onSelect(option.value),
      };
    });
  };

  const renderField = (field: EditFieldConfig) => {
    if (field.hidden) {
      return null;
    }

    const value = formValues[field.key];
    const label = t(field.label, field.label);

    if (field.key === 'value' && formValues.type === 'supplement') {
      return (
        <View key={field.key} className="gap-2">
          <Text className="ml-1 text-sm font-medium text-text-secondary">{label}</Text>
          <SegmentedControl
            options={[
              { label: t('bodyMetrics.addEntry.notTaken'), value: '0' },
              { label: t('bodyMetrics.addEntry.taken'), value: '1' },
            ]}
            value={String(value ?? '1')}
            onValueChange={(nextValue) => handleFieldChange(field.key, Number(nextValue))}
          />
        </View>
      );
    }

    if (field.key === 'value' && formValues.type === 'mood') {
      return (
        <View key={field.key} className="gap-2">
          <Text className="ml-1 text-sm font-medium text-text-secondary">{label}</Text>
          <SegmentedControl
            options={[0, 1, 2, 3, 4].map((moodValue) => ({
              label: t(`bodyMetrics.addEntry.moods.${moodValue}`),
              value: String(moodValue),
            }))}
            value={String(value ?? '2')}
            onValueChange={(nextValue) => handleFieldChange(field.key, Number(nextValue))}
          />
        </View>
      );
    }

    switch (field.type) {
      case 'text': {
        const textField = field as TextFieldConfig;
        return (
          <TextInput
            key={field.key}
            label={label}
            value={(value as string) ?? ''}
            onChangeText={(text) => handleFieldChange(field.key, text)}
            placeholder={
              textField.placeholder ? t(textField.placeholder, textField.placeholder) : undefined
            }
            required={textField.required}
            multiline={textField.multiline}
            numberOfLines={textField.multiline ? 6 : undefined}
          />
        );
      }

      case 'number': {
        const numberField = field as NumberFieldConfig;
        const isUnset = value == null;
        const numValue = (value as number) ?? numberField.min ?? 0;
        const step = numberField.step ?? 1;
        const maxFractionDigits = numberField.maxFractionDigits ?? (step % 1 === 0 ? 0 : 1);

        if (numberField.clearable && isUnset) {
          return (
            <View key={field.key} className="gap-2">
              <View className="flex-row items-center justify-between">
                <Text className="ml-1 text-sm font-medium text-text-secondary">{label}</Text>
                <Pressable
                  onPress={() => handleFieldChange(field.key, numberField.min ?? 0)}
                  className="active:opacity-70"
                >
                  <Text className="text-sm font-medium text-accent-primary">
                    {t('common.select')}
                  </Text>
                </Pressable>
              </View>
              <SkinBox className="rounded-control border border-border-default bg-bg-tint px-4 py-3">
                <Text className="text-base text-text-tertiary">
                  {numberField.unsetPlaceholder
                    ? t(numberField.unsetPlaceholder, numberField.unsetPlaceholder)
                    : t('exerciseGoals.creation.notSet')}
                </Text>
              </SkinBox>
            </View>
          );
        }

        return (
          <View key={field.key} className="gap-2">
            {numberField.clearable ? (
              <View className="flex-row items-center justify-between">
                <Text className="ml-1 text-sm font-medium text-text-secondary">{label}</Text>
                <Pressable
                  onPress={() => handleFieldChange(field.key, null)}
                  className="active:opacity-70"
                >
                  <Text className="text-sm font-medium text-accent-primary">
                    {numberField.clearLabel
                      ? t(numberField.clearLabel, numberField.clearLabel)
                      : t('common.clear')}
                  </Text>
                </Pressable>
              </View>
            ) : null}
            <StepperInput
              label={numberField.clearable ? '' : label}
              value={numValue}
              unit={numberField.unit}
              maxFractionDigits={maxFractionDigits}
              onIncrement={() => {
                const max = numberField.max ?? Infinity;
                const newValue = Math.min(numValue + step, max);
                handleFieldChange(field.key, newValue);
              }}
              onDecrement={() => {
                const min = numberField.min ?? 0;
                const newValue = Math.max(numValue - step, min);
                handleFieldChange(field.key, newValue);
              }}
              onChangeValue={(newValue) => {
                const min = numberField.min ?? 0;
                const max = numberField.max ?? Infinity;
                const clampedValue = Math.max(min, Math.min(newValue, max));
                handleFieldChange(field.key, clampedValue);
              }}
            />
          </View>
        );
      }

      case 'boolean': {
        const booleanField = field as BooleanFieldConfig;
        const boolValue = (value as boolean) ?? false;
        return (
          <ToggleInput
            key={field.key}
            items={[
              {
                key: field.key,
                label: label,
                subtitle: booleanField.subtitle
                  ? t(booleanField.subtitle, booleanField.subtitle)
                  : undefined,
                value: boolValue,
                onValueChange: (val) => handleFieldChange(field.key, val),
              },
            ]}
          />
        );
      }

      case 'select': {
        const selectField = field as SelectFieldConfig;
        const options = selectField.options;

        if (options.length <= 3) {
          return (
            <View key={field.key} className="gap-2">
              <Text className="ml-1 text-sm font-medium text-text-secondary">{label}</Text>
              <SegmentedControl
                options={options.map((opt) => ({
                  label: t(opt.label, opt.label),
                  value: String(opt.value),
                }))}
                value={String(value ?? options[0]?.value ?? '')}
                onValueChange={(val) => {
                  const originalValue = options.find((opt) => String(opt.value) === val)?.value;
                  handleFieldChange(field.key, originalValue);
                }}
              />
            </View>
          );
        }

        const selectValue =
          typeof value === 'string' || typeof value === 'number' ? value : undefined;
        const selectedOption = options.find((opt) => opt.value === selectValue);
        const selectedLabel = selectedOption
          ? t(selectedOption.label, selectedOption.label)
          : t('common.select');

        const menuItems = createBottomMenuItems(options, (val) => {
          handleFieldChange(field.key, val);
          setSelectMenuVisible(false);
          setCurrentSelectFieldKey(null);
        });

        return (
          <View key={field.key} className="gap-2">
            <Text className="ml-1 text-sm font-medium text-text-secondary">{label}</Text>
            <SkinPressable
              onPress={() => {
                setCurrentSelectFieldKey(field.key);
                setSelectMenuVisible(true);
              }}
              className="overflow-hidden rounded-control border border-border-default bg-bg-tint active:opacity-70"
            >
              <View className="flex-row items-center justify-between px-4 py-3">
                <Text className="min-w-0 flex-1 text-base text-text-primary">{selectedLabel}</Text>
                <View className="shrink-0 justify-center pl-2">
                  <ChevronIndicator
                    icon={ChevronDown}
                    size={theme.iconSize.md}
                    color={theme.colors.text.secondary}
                  />
                </View>
              </View>
            </SkinPressable>
            <BottomPopUpMenu
              visible={selectMenuVisible ? currentSelectFieldKey === field.key : false}
              onClose={() => {
                setSelectMenuVisible(false);
                setCurrentSelectFieldKey(null);
              }}
              title={label}
              items={menuItems}
            />
          </View>
        );
      }

      case 'date': {
        const dateField = field;
        const timestamp = (value as number) ?? new Date().getTime();
        const dateValue = new Date(timestamp);

        return (
          <View key={field.key} className="gap-2">
            <DatePickerInput
              label={label}
              selectedDate={dateValue}
              unset={value == null}
              unsetPlaceholder={
                'unsetPlaceholder' in dateField && dateField.unsetPlaceholder
                  ? t(dateField.unsetPlaceholder, dateField.unsetPlaceholder)
                  : undefined
              }
              onPress={() => {
                setCurrentDateFieldKey(field.key);
                setDatePickerVisible(true);
              }}
              onClear={
                'clearable' in dateField && dateField.clearable
                  ? () => handleFieldChange(field.key, null)
                  : undefined
              }
              clearLabel={
                'clearLabel' in dateField && dateField.clearLabel
                  ? t(dateField.clearLabel, dateField.clearLabel)
                  : undefined
              }
              showClearButton={Boolean('clearable' in dateField && dateField.clearable)}
            />
            <DatePickerModal
              visible={datePickerVisible ? currentDateFieldKey === field.key : false}
              onClose={() => {
                setDatePickerVisible(false);
                setCurrentDateFieldKey(null);
              }}
              selectedDate={dateValue}
              onDateSelect={(date) => {
                handleFieldChange(field.key, localDayStartMs(date));
                setDatePickerVisible(false);
                setCurrentDateFieldKey(null);
              }}
            />
          </View>
        );
      }

      case 'icon': {
        return (
          <IconPicker
            key={field.key}
            label={label}
            value={(value as string) ?? ''}
            onSelect={(iconName) => handleFieldChange(field.key, iconName)}
          />
        );
      }

      default:
        return null;
    }
  };

  if (loadError) {
    return (
      <FullScreenModal visible={visible} onClose={guard.requestClose} title={title}>
        <View className="flex-1 items-center justify-center p-6">
          <Text className="text-center text-base text-status-error/50">{loadError}</Text>
          <Button
            label={t('common.close')}
            variant="outline"
            size="sm"
            onPress={guard.requestClose}
            className="mt-4"
          />
        </View>
        <DiscardChangesModal {...guard.confirmationProps} />
      </FullScreenModal>
    );
  }

  return (
    <FullScreenModal
      visible={visible}
      onClose={guard.requestClose}
      scrollable={false}
      title={title}
      footer={
        <FormFooter
          label={submitLabel ?? t('common.saveChanges')}
          onPress={handleSave}
          loading={isSaving}
          disabled={isLoading || isSaving}
        />
      }
    >
      {isLoading ? (
        <View className="flex-1 items-center justify-center p-6">
          <Text className="text-base text-text-secondary">{t('common.loading')}</Text>
        </View>
      ) : (
        <KeyboardAwareScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.padding.base,
            paddingTop: theme.spacing.padding['6'],
            paddingBottom: theme.spacing.padding['4xl'],
          }}
          bottomOffset={16}
        >
          <View className="gap-6">
            {hint ? (
              <Text className="text-xs" style={{ color: theme.colors.text.tertiary }}>
                {hint}
              </Text>
            ) : null}
            {fields.map((field) => (
              <Fragment key={field.key}>
                {renderField(field)}
                <FieldError message={fieldErrors[field.key]} />
              </Fragment>
            ))}
          </View>
        </KeyboardAwareScrollView>
      )}
      <DiscardChangesModal {...guard.confirmationProps} />
    </FullScreenModal>
  );
}
