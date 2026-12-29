import { Download, Share2 } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { MenuButton } from 'platework/src/components/MenuButton';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { isPlated } from 'platework/src/theme/skin';
import React, { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { useChartCapture } from '@/hooks/useChartCapture';
import { useTheme } from '@/hooks/useTheme';

interface ProgressChartSectionProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  renderAction?: (color: string) => ReactNode;
}

export function ProgressChartSection({
  title,
  subtitle,
  children,
  renderAction,
}: ProgressChartSectionProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { captureRef, isCapturing, captureAndShare } = useChartCapture();
  const menuButton = (color: string) =>
    isCapturing ? null : (
      <MenuButton
        accessibilityLabel={
          Platform.OS === 'web' ? t('common.a11y.downloadImage') : t('common.a11y.shareImage')
        }
        icon={Platform.OS === 'web' ? Download : Share2}
        size="sm"
        color={color}
        onPress={() => captureAndShare(title)}
      />
    );

  const headerButtons = (color: string) => (
    <>
      {isCapturing ? null : renderAction?.(color)}
      {menuButton(color)}
    </>
  );

  if (isPlated(theme.skin)) {
    return (
      <>
        <View ref={captureRef} collapsable={false}>
          <PlatedBandCard
            tone="cyan"
            title={title}
            subtitle={subtitle}
            trailing={headerButtons(theme.skin.tones.cyan.ink)}
          >
            <View style={{ padding: 12 }}>{children}</View>
          </PlatedBandCard>
        </View>
        <View style={{ height: 16 }} />
      </>
    );
  }

  return (
    <>
      <View ref={captureRef} collapsable={false}>
        <GenericCard variant="flat">
          <View style={{ padding: 16 }}>
            <View className="mb-4 flex-row items-center justify-between">
              <View className="flex-1">
                <Text className="text-lg font-semibold text-text-primary">{title}</Text>
                {subtitle ? <Text className="text-xs text-text-tertiary">{subtitle}</Text> : null}
              </View>
              {headerButtons(theme.colors.text.tertiary)}
            </View>
            {children}
          </View>
        </GenericCard>
      </View>
      <View style={{ height: 16 }} />
    </>
  );
}
