import { HStack, Link, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  italic,
  lineLimit,
  minimumScaleFactor,
  padding,
  rotationEffect,
  shapes,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';

import { INITIAL_NUTRITION_SNAPSHOT, type NutritionWidgetSnapshot } from './widgetSnapshot';

// Half the width of the medium Nutrition widget: the calorie sticker over a column per macro,
// marked with the Home card's short name. The function body is serialized and evaluated by the
// widget extension, so it can only use its imports and its own locals.
function NutritionCompactWidget(props: NutritionWidgetSnapshot) {
  'widget';
  const { palette } = props;
  const tiles = palette.scoreTiles ?? {
    scoreFill: palette.accent,
    scoreInk: palette.background,
    noteFill: palette.track,
    noteInk: palette.secondary,
  };
  const plated = palette.retro?.scoreTiles;
  const hidden = props.calories === '—';

  const dateLabel = (color: string) => (
    <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(color)]}>
      {props.dateLabel}
    </Text>
  );

  const sticker = (size: number, tilt: number) => (
    <Text
      modifiers={[
        font({
          size,
          weight: plated ? 'heavy' : 'bold',
          design: plated ? 'default' : 'rounded',
        }),
        ...(plated ? [italic()] : []),
        foregroundStyle(hidden ? tiles.noteInk : tiles.scoreInk),
        lineLimit(1),
        minimumScaleFactor(0.6),
        padding({ horizontal: 10, vertical: 2 }),
        background(
          hidden ? tiles.noteFill : tiles.scoreFill,
          shapes.roundedRectangle({ cornerRadius: 6 })
        ),
        ...(plated
          ? [
              padding({ all: plated.outlineWidth }),
              background(
                hidden ? plated.noteOutline : plated.scoreOutline,
                shapes.roundedRectangle({ cornerRadius: 8 })
              ),
              padding({ trailing: plated.plateOffset, bottom: plated.plateOffset }),
              background(
                hidden ? plated.notePlate : plated.scorePlate,
                shapes.roundedRectangle({ cornerRadius: 8 })
              ),
            ]
          : []),
        rotationEffect(tilt),
      ]}
    >
      {hidden ? '–' : props.calories}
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
        <HStack>
          <Spacer />
          {sticker(28, -5)}
          <Spacer />
        </HStack>
        <HStack>
          <Spacer />
          <Text
            modifiers={[
              font({ size: 10, weight: 'medium' }),
              foregroundStyle(palette.secondary),
              lineLimit(1),
              minimumScaleFactor(0.6),
            ]}
          >
            {props.calorieTarget}
          </Text>
          <Spacer />
        </HStack>
        <ProgressView value={props.calorieProgress} modifiers={[tint(palette.accent)]} />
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
