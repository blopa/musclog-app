import { HStack, Image, Link, Spacer, Text, VStack } from '@expo/ui/swift-ui';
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
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';

import { type CycleWidgetSnapshot, INITIAL_CYCLE_SNAPSHOT } from './cycleWidgetSnapshot';

function CycleWidget(props: CycleWidgetSnapshot) {
  'widget';
  const { palette } = props;
  const tiles = palette.scoreTiles ?? {
    scoreFill: palette.accent,
    scoreInk: palette.background,
    noteFill: palette.track,
    noteInk: palette.secondary,
  };
  const plated = palette.retro?.scoreTiles;

  const title = (color: string) => (
    <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(color)]}>
      {props.title}
    </Text>
  );

  const body = () => {
    if (props.state === 'day') {
      return (
        <VStack
          alignment="leading"
          spacing={0}
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' })]}
        >
          {title(palette.text)}
          <Spacer />
          <HStack>
            <Spacer />
            <Text
              modifiers={[
                font({
                  size: 40,
                  weight: plated ? 'heavy' : 'bold',
                  design: plated ? 'default' : 'rounded',
                }),
                ...(plated ? [italic()] : []),
                foregroundStyle(tiles.scoreInk),
                lineLimit(1),
                minimumScaleFactor(0.6),
                padding({ horizontal: 10, vertical: 2 }),
                background(tiles.scoreFill, shapes.roundedRectangle({ cornerRadius: 6 })),
                ...(plated
                  ? [
                      padding({ all: plated.outlineWidth }),
                      background(plated.scoreOutline, shapes.roundedRectangle({ cornerRadius: 8 })),
                      padding({ trailing: plated.plateOffset, bottom: plated.plateOffset }),
                      background(plated.scorePlate, shapes.roundedRectangle({ cornerRadius: 8 })),
                    ]
                  : []),
                rotationEffect(-8),
              ]}
            >
              {props.value}
            </Text>
            <Spacer />
          </HStack>
          <HStack>
            <Spacer />
            <Text
              modifiers={[font({ size: 14, weight: 'medium' }), foregroundStyle(palette.secondary)]}
            >
              {props.caption}
            </Text>
            <Spacer />
          </HStack>
          <Spacer />
        </VStack>
      );
    }

    return (
      <VStack
        alignment="leading"
        spacing={0}
        modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' })]}
      >
        {title(palette.accent)}
        <Spacer />
        <HStack>
          <Text
            modifiers={[
              font({ size: 16, weight: 'semibold', design: 'rounded' }),
              foregroundStyle(palette.text),
              lineLimit(2),
              minimumScaleFactor(0.8),
            ]}
          >
            {props.caption}
          </Text>
          <Spacer />
          <Image systemName="arrow.up.right.circle.fill" size={24} color={palette.accent} />
        </HStack>
      </VStack>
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

export default createWidget('Cycle', CycleWidget, INITIAL_CYCLE_SNAPSHOT);
