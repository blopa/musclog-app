import { SkinTag } from 'platework/src/components/SkinTag';
import { type SkinBoxTone } from 'platework/src/theme/skinBox';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/hooks/useTheme';
import { type EatingPhaseUI } from '@/types/EatingPhaseUI';

function getPhaseTone(phase: EatingPhaseUI): SkinBoxTone {
  switch (phase) {
    case 'cutting':
      return 'highlight';
    case 'maintenance':
      return 'feature';
    case 'bulking':
      return 'info';
    case 'lean-bulk':
    default:
      return 'primary';
  }
}

function getPhaseColors(phase: EatingPhaseUI, theme: ReturnType<typeof useTheme>) {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (phase) {
    case 'cutting':
      return {
        backgroundColor: theme.colors.tint.amber10,
        borderColor: theme.colors.tint.amber10,
        textColor: theme.colors.status.amber,
      };
    case 'maintenance':
      return {
        backgroundColor: theme.colors.tint.indigo10,
        borderColor: theme.colors.tint.indigo20,
        textColor: theme.colors.status.indigoLight,
      };
    case 'bulking':
      return {
        backgroundColor: theme.colors.tint.indigo10,
        borderColor: theme.colors.tint.indigo20,
        textColor: theme.colors.status.indigoLight,
      };
    default:
      return {
        backgroundColor: theme.colors.tint.primary10,
        borderColor: theme.colors.tint.primary20,
        textColor: theme.colors.accent.primary,
      };
  }
}

interface EatingPhaseBadgeProps {
  phase: EatingPhaseUI;
  variant?: 'default' | 'compact';
  showBorder?: boolean;
}

export function EatingPhaseBadge({
  phase,
  variant = 'default',
  showBorder = true,
}: EatingPhaseBadgeProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const fontSize =
    variant === 'compact' ? theme.typography.fontSize.xxs : theme.typography.fontSize.xs;
  const paddingY = variant === 'compact' ? theme.spacing.padding.xsHalf : theme.spacing.padding.xs;

  const label = t(`eatingPhaseBadge.${phase}`);
  const { backgroundColor, borderColor, textColor } = getPhaseColors(phase, theme);

  return (
    <SkinTag
      label={label}
      tone={getPhaseTone(phase)}
      className="rounded-tag px-2"
      textClassName="font-bold"
      style={{ paddingVertical: paddingY }}
      textStyle={{ fontSize }}
      flatClassName={`rounded-tag px-2 ${showBorder ? 'border' : ''}`}
      flatStyle={{ backgroundColor, borderColor: showBorder ? borderColor : 'transparent' }}
      flatTextStyle={{ color: textColor }}
    />
  );
}
