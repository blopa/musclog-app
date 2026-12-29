import { ScanBarcode } from 'lucide-react-native';
import { TextInput } from 'platework/src/components/TextInput';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/hooks/useTheme';

type BarcodeInputProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onScanPress?: () => void;
};

export function BarcodeInput({
  label,
  value,
  onChangeText,
  placeholder,
  onScanPress,
}: BarcodeInputProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const sanitizedValue = value.replace(/\D/g, '');

  return (
    <TextInput
      label={label}
      value={sanitizedValue}
      onChangeText={(text) => onChangeText(text.replace(/\D/g, ''))}
      placeholder={placeholder}
      inputMode="numeric"
      keyboardType="numeric"
      action={
        onScanPress
          ? {
              icon: ScanBarcode,
              accessibilityLabel: t('food.actions.scanBarcode'),
              onPress: onScanPress,
              color: theme.colors.accent.primary,
            }
          : undefined
      }
    />
  );
}
