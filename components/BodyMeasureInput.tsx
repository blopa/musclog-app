import { TextInput } from 'platework/src/components/TextInput';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { HeightPickerInput } from '@/components/modals/HeightPickerInput';
import { HeightPickerModal } from '@/components/modals/HeightPickerModal';
import type { Units } from '@/constants/settings';
import { useBodyField } from '@/hooks/useBodyField';
import type { BodyMeasure } from '@/utils/bodyLimits';
import { getHeightUnit, getWeightUnit } from '@/utils/units';

const DEFAULT_PICKER_INCHES = 67;
const MAX_HEIGHT_DECIMALS = 2;

const hasTooManyDecimals = (text: string): boolean => {
  const dotIndex = text.indexOf('.');

  return dotIndex !== -1 && text.length - dotIndex - 1 > MAX_HEIGHT_DECIMALS;
};

type BodyMeasureInputProps = {
  measure: BodyMeasure;
  value: string;
  units: Units;
  label: string;
  hideLabel?: boolean;
  onChange: (value: string) => void;
  submitAttempt?: number;
  zeroIsUnset?: boolean;
  required?: boolean;
  unsetPlaceholder?: string;
};

export function BodyMeasureInput({
  measure,
  value,
  units,
  label,
  hideLabel = false,
  onChange,
  submitAttempt,
  zeroIsUnset,
  required,
  unsetPlaceholder,
}: BodyMeasureInputProps) {
  const { t } = useTranslation();
  const field = useBodyField(measure, value, units, { submitAttempt, zeroIsUnset });
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const isHeight = measure === 'height';

  if (isHeight && units === 'imperial') {
    const totalInches = parseFloat(value) || DEFAULT_PICKER_INCHES;

    return (
      <>
        <HeightPickerInput
          required={required}
          label={label}
          hideLabel={hideLabel}
          totalInches={totalInches}
          onPress={() => setIsPickerVisible(true)}
          unset={!value}
          unsetPlaceholder={unsetPlaceholder}
          error={field.error}
        />
        <HeightPickerModal
          visible={isPickerVisible}
          onClose={() => setIsPickerVisible(false)}
          totalInches={totalInches}
          onHeightSelect={(inches) => onChange(String(inches))}
          title={t('heightPicker.selectHeight')}
        />
      </>
    );
  }

  return (
    <TextInput
      label={hideLabel ? '' : label}
      value={value}
      onChangeText={(text) => {
        if (isHeight && hasTooManyDecimals(text)) {
          return;
        }

        field.onEdit();
        onChange(text);
      }}
      onBlur={field.onBlur}
      error={field.error}
      placeholder={isHeight ? '0' : '0.0'}
      keyboardType="numeric"
      selectTextOnFocus={true}
      required={required}
      icon={
        <Text className="text-center text-sm font-medium text-text-tertiary">
          {isHeight ? getHeightUnit(units) : getWeightUnit(units)}
        </Text>
      }
    />
  );
}
