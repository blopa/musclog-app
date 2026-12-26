import type { LucideIcon } from 'lucide-react-native';
import { type StyleProp, Text, type TextStyle } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import type { ToneName } from '@/utils/skin';

type PlatedFactProps = {
  icon: LucideIcon;
  tone: ToneName;
  value: string | number;
  textStyle?: StyleProp<TextStyle>;
};

export function PlatedFact({ icon: Icon, tone, value, textStyle }: PlatedFactProps) {
  const theme = useTheme();
  const { ink } = usePlatedSkin().tones[tone];

  return (
    <SkinSurface
      tone={tone}
      plate="none"
      radius={3}
      faceClassName="flex-row items-center gap-1 px-1.5 py-0.5"
    >
      <Icon size={theme.iconSize.xs} color={ink} />
      <Text className="text-xs font-semibold tabular-nums" style={[{ color: ink }, textStyle]}>
        {value}
      </Text>
    </SkinSurface>
  );
}
