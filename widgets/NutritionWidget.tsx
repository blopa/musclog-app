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
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { INITIAL_NUTRITION_SNAPSHOT, type NutritionWidgetSnapshot } from './widgetSnapshot';

// The function body is serialized and evaluated by the widget extension, so it can only use its
// imports and its own locals: no helpers or constants from this module.
function NutritionWidget(props: NutritionWidgetSnapshot, environment: WidgetEnvironment) {
  'widget';
  const { palette } = props;
  const tiles = palette.scoreTiles ?? {
    scoreFill: palette.accent,
    scoreInk: palette.background,
    noteFill: palette.track,
    noteInk: palette.secondary,
  };
  const plated = palette.retro?.scoreTiles;
  const isMedium = environment.widgetFamily === 'systemMedium';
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

  const calorieBlock = (stickerSize: number) => (
    <VStack spacing={0}>
      <HStack>
        <Spacer />
        {sticker(stickerSize, -5)}
        <Spacer />
      </HStack>
      <HStack>
        <Spacer />
        <Text
          modifiers={[
            font({ size: 11, weight: 'medium' }),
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
    </VStack>
  );

  const body = () => {
    if (props.state === 'stale') {
      return (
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
      );
    }

    if (!isMedium) {
      return (
        <VStack
          alignment="leading"
          spacing={0}
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}
        >
          {dateLabel(palette.secondary)}
          <Spacer />
          {calorieBlock(28)}
          <Spacer />
        </VStack>
      );
    }

    return (
      <HStack spacing={16} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
        <VStack alignment="leading" spacing={0} modifiers={[frame({ width: 110 })]}>
          {dateLabel(palette.secondary)}
          <Spacer />
          {calorieBlock(30)}
          <Spacer />
        </VStack>
        <VStack spacing={10} modifiers={[frame({ maxWidth: Infinity })]}>
          {props.macros.map((macro) => (
            <VStack key={macro.label} alignment="leading" spacing={4}>
              <HStack>
                <Text
                  modifiers={[
                    font({ size: 12, weight: 'semibold' }),
                    foregroundStyle(palette.text),
                  ]}
                >
                  {macro.label}
                </Text>
                <Spacer />
                <Text
                  modifiers={[
                    font({ size: 14, weight: 'bold', design: 'rounded' }),
                    foregroundStyle(palette.text),
                  ]}
                >
                  {macro.value}
                </Text>
              </HStack>
              <ProgressView value={macro.progress} modifiers={[tint(macro.color)]} />
            </VStack>
          ))}
        </VStack>
      </HStack>
    );
  };

  return (
    <Link
      destination={props.url}
      modifiers={[containerBackground(palette.background, 'widget'), widgetURL(props.url)]}
    >
      {body()}
    </Link>
  );
}

export default createWidget('Nutrition', NutritionWidget, INITIAL_NUTRITION_SNAPSHOT);
