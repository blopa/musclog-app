import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { PlatedList } from '@/components/skin/PlatedList';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import type { ToneName } from '@/utils/skin';

type PlatedBandCardProps = {
  tone: ToneName;
  plateTone?: ToneName;
  title: string;
  titleStruck?: boolean;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
  testID?: string;
};

export function PlatedBandCard({
  tone,
  plateTone,
  title,
  titleStruck = false,
  subtitle,
  leading,
  trailing,
  children,
  testID,
}: PlatedBandCardProps) {
  const displayFont = useDisplayFont();
  const { fill, ink, inkSoft } = usePlatedSkin().tones[tone];

  return (
    <PlatedList
      plateTone={plateTone}
      testID={testID}
      header={
        <View
          className="flex-row flex-wrap items-center gap-2 px-3 py-3"
          style={{ backgroundColor: fill }}
        >
          {leading}
          <View className="min-w-0 grow basis-[150px]">
            <Text
              accessibilityRole="header"
              className="pr-1 text-base font-semibold"
              style={[
                { color: ink, textDecorationLine: titleStruck ? 'line-through' : 'none' },
                displayFont,
              ]}
            >
              {title}
            </Text>
            {subtitle ? (
              <Text className="text-xs font-semibold" style={{ color: inkSoft }}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {trailing ? <View className="ml-auto shrink-0 flex-row gap-1">{trailing}</View> : null}
        </View>
      }
    >
      <View>{children}</View>
    </PlatedList>
  );
}
