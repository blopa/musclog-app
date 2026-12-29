import { HStack, Image, Link, RoundedRectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  accessibilityElement,
  accessibilityLabel,
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  italic,
  lineLimit,
  minimumScaleFactor,
  multilineTextAlignment,
  padding,
  rotationEffect,
  shapes,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import {
  type BalanceWidgetRow,
  type BalanceWidgetSnapshot,
  INITIAL_BALANCE_SNAPSHOT,
} from './balanceWidgetSnapshot';

function BalanceScoresWidget(props: BalanceWidgetSnapshot, environment: WidgetEnvironment) {
  'widget';
  const { palette } = props;
  const tiles = palette.scoreTiles!;
  const plated = palette.retro?.scoreTiles;
  const isSmall = environment.widgetFamily === 'systemSmall';

  const sticker = (row: BalanceWidgetRow) => {
    const scored = row.kind === 'score';
    const inset = scored ? 6 : 4;

    return (
      <Text
        modifiers={[
          font(
            scored
              ? {
                  size: isSmall ? 28 : 40,
                  weight: plated ? 'heavy' : 'bold',
                  design: plated ? 'default' : 'rounded',
                }
              : { size: isSmall ? 10 : 13, weight: 'semibold' }
          ),
          ...(plated && scored ? [italic()] : []),
          foregroundStyle(scored ? tiles.scoreInk : tiles.noteInk),
          lineLimit(scored ? 1 : 3),
          minimumScaleFactor(0.6),
          multilineTextAlignment('center'),
          padding({ horizontal: isSmall ? inset : 10, vertical: scored ? 2 : 6 }),
          background(
            scored ? tiles.scoreFill : tiles.noteFill,
            shapes.roundedRectangle({ cornerRadius: 6 })
          ),
          ...(plated
            ? [
                padding({ all: plated.outlineWidth }),
                background(
                  scored ? plated.scoreOutline : plated.noteOutline,
                  shapes.roundedRectangle({ cornerRadius: 8 })
                ),
                padding({ trailing: plated.plateOffset, bottom: plated.plateOffset }),
                background(
                  scored ? plated.scorePlate : plated.notePlate,
                  shapes.roundedRectangle({ cornerRadius: 8 })
                ),
              ]
            : []),
          rotationEffect(scored ? row.tilt : row.tilt / 3),
        ]}
      >
        {scored ? row.score : row.caption}
      </Text>
    );
  };

  const column = (row: BalanceWidgetRow) => (
    <VStack
      key={row.key}
      alignment="leading"
      spacing={isSmall ? 4 : 6}
      modifiers={[
        frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }),
        accessibilityElement('ignore'),
        accessibilityLabel(row.accessibilityLabel),
      ]}
    >
      <Text
        modifiers={[
          font({ size: isSmall ? 12 : 15, weight: 'semibold' }),
          foregroundStyle(palette.text),
          lineLimit(1),
          minimumScaleFactor(0.6),
        ]}
      >
        {row.label}
      </Text>
      <Spacer minLength={0} />
      <HStack>
        <Spacer minLength={0} />
        {sticker(row)}
        <Spacer minLength={0} />
      </HStack>
      {row.kind === 'score' ? (
        <HStack>
          <Spacer minLength={0} />
          <Text
            modifiers={[
              font({ size: isSmall ? 10 : 13, weight: 'medium' }),
              foregroundStyle(palette.secondary),
              lineLimit(3),
              minimumScaleFactor(0.7),
              multilineTextAlignment('center'),
            ]}
          >
            {row.caption}
          </Text>
          <Spacer minLength={0} />
        </HStack>
      ) : null}
      <Spacer minLength={0} />
    </VStack>
  );

  const body = () => {
    if (props.state !== 'ready') {
      return (
        <VStack
          alignment="leading"
          spacing={0}
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' })]}
        >
          <Text
            modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(palette.accent)]}
          >
            {props.title}
          </Text>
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
              {props.message}
            </Text>
            <Spacer />
            <Image systemName="arrow.up.right.circle.fill" size={24} color={palette.accent} />
          </HStack>
        </VStack>
      );
    }

    return (
      <HStack spacing={isSmall ? 6 : 14}>
        {props.rows.flatMap((row, index) =>
          index === 0
            ? [column(row)]
            : [
                <RoundedRectangle
                  key={`${row.key}-divider`}
                  cornerRadius={0}
                  modifiers={[
                    foregroundStyle(tiles.divider),
                    frame({
                      minWidth: tiles.dividerWidth,
                      maxWidth: tiles.dividerWidth,
                      maxHeight: Infinity,
                    }),
                  ]}
                />,
                column(row),
              ]
        )}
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

export default createWidget('BalanceScores', BalanceScoresWidget, INITIAL_BALANCE_SNAPSHOT);
