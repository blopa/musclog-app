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
// 30 days into three rows of ten (oldest first, down each column) so the square stays filled;
// the medium one keeps the single strip per source.
function ActivityHeatmapWidget(props: ActivityWidgetSnapshot, environment: WidgetEnvironment) {
  'widget';
  const { palette } = props;
  const { retro } = palette;
  const activity = retro?.activity;
  const chrome = palette.retro?.activity.chrome ?? {
    labelFill: palette.text,
    labelInk: palette.background,
    workoutFill: palette.track,
    workoutInk: palette.text,
    foodFill: palette.accent,
    foodInk: palette.background,
    laneFill: palette.track,
    laneOutline: palette.secondary,
    lanePlate: palette.track,
  };
  const isSmall = environment.widgetFamily === 'systemSmall';
  const smallRowLength = 10;
  const compactLaneSpacing = activity ? 5 : 6;
  const wideLaneSpacing = activity ? 8 : 12;

  const badge = (fill: string) => [
    padding({ horizontal: 4, vertical: 1 }),
    background(fill, shapes.roundedRectangle({ cornerRadius: 2 })),
  ];
  const lane = [
    padding({ horizontal: 3, vertical: 1 }),
    background(chrome.laneFill, shapes.roundedRectangle({ cornerRadius: 3 })),
    padding({ all: 1 }),
    background(chrome.laneOutline, shapes.roundedRectangle({ cornerRadius: 4 })),
    shadow({ color: chrome.lanePlate, radius: 0, x: 1, y: 1 }),
    padding({ trailing: 1, bottom: 1 }),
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
    const rowCount = Math.ceil(levels.length / smallRowLength);
    const lines = Array.from({ length: rowCount }, () => [] as number[]);
    levels.forEach((level, index) => {
      lines[index % rowCount].push(level);
    });

    return (
      <VStack alignment="leading" spacing={activity ? 1 : 2}>
        {lines.map((line, lineIndex) => strip(line, `${key}-${lineIndex}`, activity ? 7 : 8))}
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
        <Text
          modifiers={[
            font({ size: 12, weight: 'semibold' }),
            foregroundStyle(activity ? chrome.labelInk : palette.accent),
            ...(activity ? badge(chrome.labelFill) : []),
            lineLimit(1),
            minimumScaleFactor(0.7),
          ]}
        >
          {props.title}
        </Text>
        <Spacer minLength={isSmall ? 4 : 8} />
        <VStack alignment="leading" spacing={isSmall ? compactLaneSpacing : wideLaneSpacing}>
          {props.rows.map((row) => {
            const days = isSmall ? grid(row.levels, row.key) : strip(row.levels, row.key, 20);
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
                    foregroundStyle(isFood ? chrome.foodInk : chrome.workoutInk),
                    frame({ width: isSmall ? 13 : 19, height: isSmall ? 13 : 19 }),
                    ...badge(isFood ? chrome.foodFill : chrome.workoutFill),
                    accessibilityLabel(row.label),
                  ]}
                />
                <VStack modifiers={lane}>{days}</VStack>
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
      modifiers={[containerBackground(palette.background, 'widget'), widgetURL(props.url)]}
    >
      {body()}
    </Link>
  );
}

export default createWidget('ActivityHeatmap', ActivityHeatmapWidget, INITIAL_ACTIVITY_SNAPSHOT);
