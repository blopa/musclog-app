import type { LucideIcon } from 'lucide-react-native';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { useTheme } from '@/hooks/useTheme';

export type ChoiceCopy = {
  icon: LucideIcon;
  labelKey: string;
  descriptionKey: string;
};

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
  const theme = useTheme();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const SelectedIcon = choices[value].icon;

  return (
    <>
      <SettingsCard
        icon={<SelectedIcon size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
        title={title}
        subtitle={t(choices[value].labelKey)}
        onPress={() => setOpen(true)}
      />
      <BottomPopUpMenu
        visible={open}
        onClose={() => setOpen(false)}
        title={title}
        subtitle={popupSubtitle}
        items={options.map((option) => ({
          icon: choices[option].icon,
          selected: option === value,
          title: t(choices[option].labelKey),
          description: t(choices[option].descriptionKey),
          onPress: () => {
            setOpen(false);
            onChange(option);
          },
        }))}
      />
    </>
  );
}
