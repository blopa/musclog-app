import { SkinBox, useSkinInk } from 'platework/src/skin/SkinBox';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

interface OpticalCameraHintCardProps {
  title: string;
  message: string;
  warning?: string;
  children?: ReactNode;
  className?: string;
}

export function OpticalCameraHintCard({
  children,
  className,
  message,
  title,
  warning,
}: OpticalCameraHintCardProps) {
  const theme = useTheme();
  const infoInk = useSkinInk('info');

  return (
    <SkinBox
      tone="info"
      className={`gap-2 rounded-card p-4 ${className ?? ''}`}
      style={{ backgroundColor: theme.colors.background.card }}
    >
      <Text className="font-bold text-text-primary">{title}</Text>
      <Text className="text-xs text-text-secondary">{message}</Text>
      {warning ? (
        <Text className="text-xs" style={{ color: infoInk ?? theme.colors.status.warning }}>
          {warning}
        </Text>
      ) : null}
      {children}
    </SkinBox>
  );
}
