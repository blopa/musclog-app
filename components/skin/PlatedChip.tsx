import type { LucideIcon } from 'lucide-react-native';
import { Text } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { tiltFor, type ToneName } from '@/utils/skin';

type PlatedChipProps = {
  icon?: LucideIcon;
  caption?: string;
  label: string;
  tone: ToneName;
  index?: number;
};

export function PlatedChip({ icon: Icon, caption, label, tone, index = 0 }: PlatedChipProps) {
  const theme = useTheme();
  const { tones } = usePlatedSkin();

  return (
    <SkinSurface
      tone={tone}
      plate="sm"
      outlineColor={tones.dark.outline}
      radius={theme.borderRadius.tag}
      style={{ transform: [{ rotate: `${tiltFor(index)}deg` }] }}
      faceClassName="flex-row items-center gap-1.5 px-2.5 py-1.5"
    >
      {Icon ? <Icon size={theme.iconSize.xs} color={tones[tone].ink} strokeWidth={2.5} /> : null}
      {caption ? (
        <Text className="text-xs" style={{ color: tones[tone].inkSoft }}>
          {caption}
        </Text>
      ) : null}
      <Text className="text-xs font-semibold" style={{ color: tones[tone].ink }}>
        {label}
      </Text>
    </SkinSurface>
  );
}
