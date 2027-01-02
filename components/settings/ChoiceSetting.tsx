import type { LucideIcon } from 'lucide-react-native';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import type { ChoiceCopy } from '@/constants/settingChoices';
import { useTheme } from '@/hooks/useTheme';

export type PreparedChoice<T extends string> = {
  value: T;
  icon: LucideIcon;
  title: string;
  description?: string;
};

type PreparedChoiceSettingProps<T extends string> = {
  title: string;
  popupSubtitle: string;
  value: T;
  options: readonly PreparedChoice<T>[];
  onChange: (value: T) => void;
};

export function PreparedChoiceSetting<T extends string>({
  title,
  popupSubtitle,
  value,
  options,
  onChange,
}: PreparedChoiceSettingProps<T>) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value) ?? options[0];
  const SelectedIcon = selected.icon;

  return (
    <>
      <SettingsCard
        icon={<SelectedIcon size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
        title={title}
        subtitle={selected.title}
        onPress={() => setOpen(true)}
      />
      <BottomPopUpMenu
        visible={open}
        onClose={() => setOpen(false)}
        title={title}
        subtitle={popupSubtitle}
        items={options.map((option) => ({
          icon: option.icon,
          selected: option.value === value,
          title: option.title,
          description: option.description,
          onPress: () => {
            setOpen(false);
            onChange(option.value);
          },
        }))}
      />
    </>
  );
}

type ChoiceSettingProps<T extends string> = {
  title: string;
  popupSubtitle: string;
  value: T;
  options: readonly T[];
  choices: Record<T, ChoiceCopy>;
  onChange: (value: T) => void;
};

export function ChoiceSetting<T extends string>({
  title,
  popupSubtitle,
  value,
  options,
  choices,
  onChange,
}: ChoiceSettingProps<T>) {
  const { t } = useTranslation();

  return (
    <PreparedChoiceSetting
      title={title}
      popupSubtitle={popupSubtitle}
      value={value}
      options={options.map((option) => ({
        value: option,
        icon: choices[option].icon,
        title: t(choices[option].labelKey),
        description: t(choices[option].descriptionKey),
      }))}
      onChange={onChange}
    />
  );
}
