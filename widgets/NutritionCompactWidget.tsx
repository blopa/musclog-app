import { Gauge, HStack, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  italic,
  lineLimit,
  minimumScaleFactor,
  scaleEffect,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';

import { INITIAL_NUTRITION_SNAPSHOT, type NutritionWidgetSnapshot } from './widgetSnapshot';

// Half the width of the medium Nutrition widget: the ring over a column per macro, marked with the
// Home card's short name. The function body is serialized and evaluated by the widget
// extension, so it can only use its imports and its own locals.
function NutritionCompactWidget(props: NutritionWidgetSnapshot) {
  'widget';
  const { palette } = props;
  const { retro } = palette;
  const ringSize = 84;
  const gaugeInset = 0.7;

  const dateLabel = (color: string) => (
    <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(color)]}>
      {props.dateLabel}
    </Text>
  );

  const body =
    props.state === 'stale' ? (
      <VStack
        alignment="leading"
        spacing={4}
        modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' })]}
      >
        {dateLabel(palette.accent)}
        <Spacer />
        <Text
          modifiers={[
            font({ size: 15, weight: 'semibold', design: 'rounded' }),
            foregroundStyle(palette.text),
          ]}
        >
          {props.refreshMessage}
        </Text>
      </VStack>
    ) : (
      <VStack spacing={6} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
        <HStack>
          {dateLabel(palette.secondary)}
          <Spacer />
        </HStack>
        <ZStack alignment="center" modifiers={[frame({ width: ringSize, height: ringSize })]}>
          <Gauge
            value={props.calorieProgress}
            min={0}
            max={1}
            modifiers={[
              gaugeStyle('circularCapacity'),
              tint(palette.accent),
              frame({ width: ringSize * gaugeInset, height: ringSize * gaugeInset }),
              scaleEffect(1 / gaugeInset),
            ]}
          />
          <VStack spacing={0} modifiers={[frame({ width: ringSize - 24 })]}>
            <Text
              modifiers={[
                font({
                  size: 20,
                  weight: retro ? 'heavy' : 'bold',
                  design: retro ? 'default' : 'rounded',
                }),
                ...(retro ? [italic()] : []),
                foregroundStyle(palette.text),
                lineLimit(1),
                minimumScaleFactor(0.5),
              ]}
            >
              {props.calories}
            </Text>
            <Text
              modifiers={[
                font({ size: 9, weight: 'medium' }),
                foregroundStyle(palette.secondary),
                lineLimit(1),
                minimumScaleFactor(0.6),
              ]}
            >
              {props.calorieTarget}
            </Text>
          </VStack>
        </ZStack>
        <HStack spacing={4}>
          {props.macros.map((macro) => (
            <VStack key={macro.label} spacing={0} modifiers={[frame({ maxWidth: Infinity })]}>
              <Text modifiers={[font({ size: 10, weight: 'bold' }), foregroundStyle(macro.color)]}>
                {macro.shortLabel}
              </Text>
              <Text
                modifiers={[
                  font({ size: 12, weight: 'bold', design: 'rounded' }),
                  foregroundStyle(palette.text),
                  lineLimit(1),
                  minimumScaleFactor(0.6),
                ]}
              >
                {macro.value}
              </Text>
            </VStack>
          ))}
        </HStack>
      </VStack>
    );

  return (
    <Link
      destination={props.url}
      modifiers={[containerBackground(palette.background, 'widget'), widgetURL(props.url)]}
    >
      {body}
    </Link>
  );
}

export default createWidget('NutritionCompact', NutritionCompactWidget, INITIAL_NUTRITION_SNAPSHOT);
