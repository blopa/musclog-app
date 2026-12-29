import { HStack, Link, RoundedRectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  padding,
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
  const activity = palette.retro?.activity;
  const isSmall = environment.widgetFamily === 'systemSmall';
  const smallRowLength = 10;
  const divider = palette.scoreTiles?.dividerWidth ?? 1;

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
        spacing={4}
        modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' })]}
      >
        {props.rows.flatMap((row, index) => {
          const days = isSmall ? grid(row.levels, row.key) : strip(row.levels, row.key, 20);
          const line = (
            <VStack key={row.key} alignment="leading" spacing={2}>
              <HStack>
                <Text
                  modifiers={[
                    font({ size: 12, weight: 'semibold' }),
                    foregroundStyle(palette.text),
                    lineLimit(1),
                  ]}
                >
                  {row.label}
                </Text>
                <Spacer />
                {index === 0 ? (
                  <Text
                    modifiers={[
                      font({ size: 10, weight: 'medium' }),
                      foregroundStyle(palette.secondary),
                      lineLimit(1),
                      minimumScaleFactor(0.6),
                    ]}
                  >
                    {props.title}
                  </Text>
                ) : null}
              </HStack>
              {days}
            </VStack>
          );

          return index === 0
            ? [line]
            : [
                <RoundedRectangle
                  key={`${row.key}-divider`}
                  cornerRadius={0}
                  modifiers={[
                    foregroundStyle(palette.scoreTiles?.divider ?? palette.track),
                    frame({ maxWidth: Infinity, minHeight: divider, maxHeight: divider }),
                  ]}
                />,
                line,
              ];
        })}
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
