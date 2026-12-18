import { HStack, Image, Link, RoundedRectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  padding,
  shadow,
  shapes,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { type ActivityWidgetSnapshot, INITIAL_ACTIVITY_SNAPSHOT } from './activityWidgetSnapshot';

// The function body is serialized and evaluated by the widget extension, so it can only use its
// imports and its own locals: no helpers or constants from this module. Each square shares the
// row's width equally, like the Home heatmap's compact card. The small widget wraps each source's
// 30 days into three rows of ten (oldest first, read left to right) so the square stays filled;
// the medium one keeps the single strip per source.
function ActivityHeatmapWidget(props: ActivityWidgetSnapshot, environment: WidgetEnvironment) {
  'widget';
  const { palette } = props;
  const { retro } = palette;
  const activity = retro?.activity;
  const isSmall = environment.widgetFamily === 'systemSmall';
  const smallRowLength = 10;
  const compactLaneSpacing = activity ? 5 : 6;
  const wideLaneSpacing = activity ? 8 : 12;

  // A solid, zero-blur drop shadow gives the inset components the same hard offset as Home.
  // Reserve that space in the layout so the shadows never overlap the next tile or widget edge.
  const plate = (
    fill: string,
    outline: string,
    back: string,
    radius: number,
    stroke: number,
    offset: number
  ) => [
    background(fill, shapes.roundedRectangle({ cornerRadius: Math.max(0, radius - stroke) })),
    padding({ all: stroke }),
    background(outline, shapes.roundedRectangle({ cornerRadius: radius })),
    shadow({ color: back, radius: 0, x: offset, y: offset }),
    padding({ trailing: offset, bottom: offset }),
  ];

  const strip = (levels: number[], key: string, squareHeight: number) => (
    <HStack key={key} spacing={activity ? 1 : 2}>
      {levels.map((level, index) => (
        <RoundedRectangle
          key={`${key}-${index}`}
          cornerRadius={activity ? 0.5 : 2}
          modifiers={[
            foregroundStyle(props.levelColors[level]),
            frame({ maxWidth: Infinity, minHeight: squareHeight, maxHeight: squareHeight }),
            ...(activity
              ? [
                  // Paint a small dark bevel below each day without consuming another view.
                  padding({ top: 0.65, horizontal: 0.65, bottom: 1.5 }),
                  background(activity.cellEdge, shapes.roundedRectangle({ cornerRadius: 1.25 })),
                ]
              : []),
          ]}
        />
      ))}
    </HStack>
  );

  const grid = (levels: number[], key: string) => {
    const lines: number[][] = [];
    for (let start = 0; start < levels.length; start += smallRowLength) {
      lines.push(levels.slice(start, start + smallRowLength));
    }

    return (
      <VStack alignment="leading" spacing={activity ? 1 : 2}>
        {lines.map((line, lineIndex) => strip(line, `${key}-${lineIndex}`, activity ? 4.5 : 8))}
      </VStack>
    );
  };

  const body = () => {
    if (props.state === 'stale') {
      return (
        <VStack
          alignment="leading"
          spacing={4}
          modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' })]}
        >
          <Text
            modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(palette.accent)]}
          >
            {props.title}
          </Text>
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

    return (
      <VStack
        alignment="leading"
        spacing={0}
        modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' })]}
      >
        {activity ? (
          <Text
            modifiers={[
              font({ size: isSmall ? 10 : 12, weight: 'semibold' }),
              foregroundStyle(activity.labelInk),
              lineLimit(1),
              minimumScaleFactor(0.7),
              padding({ horizontal: 5, vertical: 1 }),
              ...plate(activity.labelFill, activity.laneOutline, activity.lanePlate, 3, 1, 2),
            ]}
          >
            {props.title}
          </Text>
        ) : (
          <Text
            modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(palette.accent)]}
          >
            {props.title}
          </Text>
        )}
        <Spacer minLength={isSmall ? 4 : 8} />
        <VStack alignment="leading" spacing={isSmall ? compactLaneSpacing : wideLaneSpacing}>
          {props.rows.map((row) => {
            const days = isSmall
              ? grid(row.levels, row.key)
              : strip(row.levels, row.key, activity ? 13 : 20);
            if (!activity) {
              return (
                <VStack key={row.key} alignment="leading" spacing={isSmall ? 3 : 5}>
                  <Text
                    modifiers={[
                      font({ size: 11, weight: 'medium' }),
                      foregroundStyle(palette.secondary),
                      lineLimit(1),
                    ]}
                  >
                    {row.label}
                  </Text>
                  {days}
                </VStack>
              );
            }

            const isFood = row.key === 'nutrition';
            return (
              <HStack key={row.key} spacing={isSmall ? 4 : 6}>
                <Image
                  systemName={isFood ? 'fork.knife' : 'dumbbell.fill'}
                  modifiers={[
                    font({ size: isSmall ? 9 : 13, weight: 'semibold' }),
                    foregroundStyle(isFood ? activity.foodInk : activity.workoutInk),
                    frame({ width: isSmall ? 13 : 19, height: isSmall ? 13 : 19 }),
                    ...plate(
                      isFood ? activity.foodFill : activity.workoutFill,
                      activity.laneOutline,
                      activity.lanePlate,
                      4,
                      1,
                      2
                    ),
                    accessibilityLabel(row.label),
                  ]}
                />
                <VStack
                  modifiers={[
                    padding({ all: isSmall ? 2 : 3 }),
                    ...plate(activity.laneFill, activity.laneOutline, activity.lanePlate, 4, 1, 2),
                  ]}
                >
                  {days}
                </VStack>
              </HStack>
            );
          })}
        </VStack>
        <Spacer minLength={0} />
      </VStack>
    );
  };

  return (
    <Link
      destination={props.url}
      modifiers={[
        ...(retro
          ? [
              padding({ all: 4 }),
              ...plate(
                palette.background,
                retro.outline,
                retro.plate,
                8,
                Math.min(retro.outlineWidth, 2),
                Math.min(retro.offset, 4)
              ),
            ]
          : []),
        containerBackground(palette.background, 'widget'),
        widgetURL(props.url),
      ]}
    >
      {body()}
    </Link>
  );
}

export default createWidget('ActivityHeatmap', ActivityHeatmapWidget, INITIAL_ACTIVITY_SNAPSHOT);
