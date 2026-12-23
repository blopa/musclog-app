import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Platform, ScrollView as RNScrollView, View } from 'react-native';
import { ScrollView as GHScrollView } from 'react-native-gesture-handler';

import { Chip } from '@/components/theme/Chip';
import { hidesContentToTheRight } from '@/components/workout/session/scrollOverflow';
import { useSurfaceColor } from '@/context/SurfaceColorContext';
import { addOpacityToHex } from '@/theme';
import type { AmountUnitChoice } from '@/utils/foodAmountEntry';

const EDGE_FADE_WIDTH = 40;
const EDGE_FADE_STOPS = [
  { alpha: 0, location: 0 },
  { alpha: 0.35, location: 0.35 },
  { alpha: 0.75, location: 0.7 },
  { alpha: 1, location: 1 },
] as const;

const UnitScrollView = Platform.OS === 'ios' ? RNScrollView : GHScrollView;

export function UnitChipRow({
  choices,
  choiceLabels,
  selected,
  label,
  massUnitLabel,
  gap,
  verticalPadding,
  onChoice,
}: {
  choices: readonly AmountUnitChoice[];
  choiceLabels: Record<string, string>;
  selected: AmountUnitChoice;
  label: string;
  massUnitLabel: string;
  gap: number;
  verticalPadding: number;
  onChoice: (choice: AmountUnitChoice) => void;
}) {
  const surface = useSurfaceColor();
  const [viewportWidth, setViewportWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const hasMoreRight = hidesContentToTheRight(viewportWidth, contentWidth, offsetX);

  return (
    <View>
      <UnitScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(event) => setViewportWidth(event.nativeEvent.layout.width)}
        onContentSizeChange={(width) => setContentWidth(width)}
        onScroll={(event) => setOffsetX(event.nativeEvent.contentOffset.x)}
        scrollEventThrottle={32}
        contentContainerStyle={{ gap, paddingVertical: verticalPadding }}
        className="flex-row"
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        testID="amount-unit-scroll"
      >
        {choices.map((choice) => (
          <Chip
            key={choice}
            label={choice === 'mass' ? massUnitLabel : choiceLabels[choice]}
            selected={choice === selected}
            onPress={() => onChoice(choice)}
            testID={`amount-unit-${choice}`}
          />
        ))}
      </UnitScrollView>
      {hasMoreRight ? (
        <LinearGradient
          testID="amount-unit-fade"
          pointerEvents="none"
          colors={[
            addOpacityToHex(surface, EDGE_FADE_STOPS[0].alpha),
            addOpacityToHex(surface, EDGE_FADE_STOPS[1].alpha),
            addOpacityToHex(surface, EDGE_FADE_STOPS[2].alpha),
            addOpacityToHex(surface, EDGE_FADE_STOPS[3].alpha),
          ]}
          locations={[
            EDGE_FADE_STOPS[0].location,
            EDGE_FADE_STOPS[1].location,
            EDGE_FADE_STOPS[2].location,
            EDGE_FADE_STOPS[3].location,
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: EDGE_FADE_WIDTH }}
        />
      ) : null}
    </View>
  );
}
