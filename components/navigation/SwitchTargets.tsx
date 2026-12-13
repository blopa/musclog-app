import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { NavOverlayTarget } from '@/components/navigation/NavOverlayFrame';
import { useTheme } from '@/hooks/useTheme';

const TARGET_SIZE = 48;

const BUTTON_GAP = 12;

export type ButtonSpot = {
  centerX: number;
  centerFromBottom: number;
  radius: number;
};

type SwitchTargetsProps = {
  icon: LucideIcon;
  /** The drag's signed progress: negative to the left, positive to the right. */
  side: number;
  spot: ButtonSpot;
};

/** What the centre button turns into, waiting on both sides of it for a sideways swipe. */
export function SwitchTargets({ icon: Icon, side, spot }: SwitchTargetsProps) {
  const theme = useTheme();
  const clearance = spot.radius + BUTTON_GAP;
  const target = (progress: number) => {
    const highlighted = progress >= 0.5;

    return (
      <NavOverlayTarget
        icon={Icon}
        size={TARGET_SIZE}
        iconSize={theme.iconSize.lg}
        progress={progress}
        highlighted={highlighted}
        tone={highlighted ? 'yellow' : 'paper'}
        flatIconColor={highlighted ? theme.colors.text.onAccent : theme.colors.text.alwaysWhite}
      />
    );
  };

  return (
    <View
      pointerEvents="none"
      accessible={false}
      className="absolute left-0 right-0"
      style={{ bottom: spot.centerFromBottom - TARGET_SIZE / 2, height: TARGET_SIZE }}
    >
      <View
        className="absolute bottom-0 left-0 top-0 flex-row items-center justify-end gap-2"
        style={{ width: Math.max(spot.centerX - clearance, 0) }}
      >
        <ChevronLeft size={theme.iconSize.md} color={theme.colors.overlay.alwaysWhite70} />
        {target(Math.max(-side, 0))}
      </View>
      <View
        className="absolute bottom-0 right-0 top-0 flex-row items-center gap-2"
        style={{ left: spot.centerX + clearance }}
      >
        {target(Math.max(side, 0))}
        <ChevronRight size={theme.iconSize.md} color={theme.colors.overlay.alwaysWhite70} />
      </View>
    </View>
  );
}
