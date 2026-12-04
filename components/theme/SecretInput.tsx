import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { TextInput } from './TextInput';

type SecretInputProps = {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
};

export function SecretInput({ label = '', value, onChangeText, placeholder }: SecretInputProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  return (
    <TextInput
      label={label}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      secureTextEntry={!visible}
      action={{
        icon: visible ? Eye : EyeOff,
        accessibilityLabel: t(visible ? 'common.a11y.hideValue' : 'common.a11y.showValue'),
        onPress: () => setVisible((v) => !v),
      }}
    />
  );
}

export default SecretInput;
