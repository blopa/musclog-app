import { Button } from 'platework/src/components/Button';
import { ToggleInput, type ToggleItem } from 'platework/src/components/ToggleInput';
import { SkinBox } from 'platework/src/skin/SkinBox';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type ProviderCardProps = {
  title: string;
  toggle: ToggleItem;
  children: ReactNode;
};

export function ProviderCard({ title, toggle, children }: ProviderCardProps) {
  const theme = useTheme();

  return (
    <View>
      <Text
        className="mb-2 px-5 text-xs font-semibold"
        style={{ color: theme.colors.accent.primary }}
      >
        {title}
      </Text>

      <ToggleInput items={[toggle]} />

      {toggle.value ? (
        <SkinBox
          style={{
            backgroundColor: theme.colors.background.card,
            borderRadius: theme.borderRadius.lg,
            borderWidth: theme.borderWidth.thin,
            borderColor: theme.colors.border.light,
            overflow: 'hidden',
          }}
        >
          {children}
        </SkinBox>
      ) : null}
    </View>
  );
}

export function ProviderCardBlock({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const theme = useTheme();

  return (
    <View
      className={className}
      style={{
        padding: theme.spacing.padding.base,
        borderBottomWidth: theme.borderWidth.thin,
        borderBottomColor: theme.colors.border.light,
      }}
    >
      {children}
    </View>
  );
}

export function ProviderCardHint({ children }: { children: string }) {
  const theme = useTheme();

  return (
    <Text
      style={{
        fontSize: theme.typography.fontSize.xs,
        color: theme.colors.text.tertiary,
        marginTop: theme.spacing.padding.sm,
        marginLeft: theme.spacing.padding.xs,
      }}
    >
      {children}
    </Text>
  );
}

export function ProviderSaveButton({ dirty, onPress }: { dirty: boolean; onPress: () => void }) {
  const { t } = useTranslation();

  return (
    <View className="mb-2 mt-3">
      <Button
        label={dirty ? t('settings.aiSettings.save') : t('settings.aiSettings.saved')}
        onPress={onPress}
        disabled={!dirty}
        size="sm"
        width="full"
        variant={dirty ? 'accent' : 'outline'}
      />
    </View>
  );
}
