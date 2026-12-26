import { Box, Button, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  height,
  padding,
  paddingAll,
  size,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { type ActivityWidgetSnapshot, INITIAL_ACTIVITY_SNAPSHOT } from './activityWidgetSnapshot';

// The 2×1 launcher slot wraps each source into two lines of 15. Glance allows at most
// 10 children per container and no weights for shrinking, so a line has three groups
// of five fixed cells. The root Button remains the whole-widget deep-link target.
function ActivityHeatmapWidget(
  props: ActivityWidgetSnapshot,
  environment?: WidgetEnvironment & { widgetWidthDp?: number }
) {
  'widget';
  const { palette } = props;
  const { retro } = palette;
  const plated = retro?.activity;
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
  const groupSize = 5;
  const squaresPerRow = 15;

  // Glance already knows the exact launcher slot. Round widths down in dp and
  // reserve four extra dp for native pixel rounding across the individual cells.
  const availableWidth = environment?.widgetWidthDp;
  const hasWidth =
    typeof availableWidth === 'number' && Number.isFinite(availableWidth) && availableWidth > 0;
  const gutter = hasWidth && availableWidth >= 176 ? 8 : 4;
  const gap = hasWidth && availableWidth < 176 ? 1 : 2;
  const frameWidth = plated ? 7 : 0; // 2dp inset and 1dp stroke per side, plus 1dp offset.
  const cellBudget = hasWidth
    ? Math.max(
        squaresPerRow * 3,
        Math.floor(availableWidth) - 2 * gutter - frameWidth - 4 - (squaresPerRow - 1) * gap
      )
    : squaresPerRow * 8;
  const cellWidth = Math.floor(cellBudget / squaresPerRow);
  const extraCells = cellBudget % squaresPerRow;
  const showWallpaper = !!plated && props.state === 'ready';

  const squareRow = (levels: number[], rowKey: string) => {
    const groups: number[][] = [];
    for (let start = 0; start < levels.length; start += groupSize) {
      groups.push(levels.slice(start, start + groupSize));
    }

    return (
      <Row verticalAlignment="center">
        {groups.map((group, groupIndex) => (
          <Row key={`${rowKey}-${groupIndex}`} verticalAlignment="center">
            {group.flatMap((level, index) => {
              const column = groupIndex * groupSize + index;
              const cell = cellWidth + (column < extraCells ? 1 : 0);
              const square = (
                <Box
                  key={`${rowKey}-${groupIndex}-${index}`}
                  modifiers={[
                    size(cell, plated ? 8 : 9),
                    background(plated?.cellEdge ?? props.levelColors[level]),
                    cornerRadius(plated ? 1 : 2),
                  ]}
                >
                  {plated ? (
                    <Box
                      modifiers={[
                        size(cell - 1, 6),
                        background(props.levelColors[level]),
                        cornerRadius(1),
                      ]}
                    />
                  ) : null}
                </Box>
              );
              return groupIndex === 0 && index === 0
                ? [square]
                : [
                    <Spacer
                      key={`${rowKey}-${groupIndex}-${index}-gap`}
                      modifiers={[width(!hasWidth && plated && index % 2 === 0 ? 1 : gap)]}
                    />,
                    square,
                  ];
            })}
          </Row>
        ))}
      </Row>
    );
  };

  const squares = (levels: number[], rowKey: string) => {
    const top: number[] = [];
    const bottom: number[] = [];
    levels.forEach((level, index) => (index % 2 === 0 ? top : bottom).push(level));

    return (
      <Column horizontalAlignment="start">
        {squareRow(top.slice(0, squaresPerRow), `${rowKey}-a`)}
        <Spacer modifiers={[height(2)]} />
        {squareRow(bottom.slice(0, squaresPerRow), `${rowKey}-b`)}
      </Column>
    );
  };

  const badge = (label: string, fill: string, ink: string, fontSize: number) => (
    <Text
      modifiers={[background(fill), padding(3, 0, 3, 0), cornerRadius(1)]}
      style={{ fontSize, fontWeight: 'bold' }}
      color={ink}
      maxLines={1}
    >
      {label}
    </Text>
  );

  const readyBody = (
    <Column
      verticalArrangement="center"
      horizontalAlignment="center"
      modifiers={[fillMaxSize(), padding(gutter, plated ? 3 : 6, gutter, plated ? 3 : 6)]}
    >
      <Column horizontalAlignment="start">
        {plated ? badge(props.title, chrome.labelFill, chrome.labelInk, 11) : null}
        {props.rows.map((row, rowIndex) => {
          const food = row.key === 'nutrition';
          return (
            <Column key={row.key} horizontalAlignment="start">
              {rowIndex > 0 || plated ? <Spacer modifiers={[height(plated ? 3 : 6)]} /> : null}
              {plated ? (
                <Box modifiers={[background(chrome.lanePlate), padding(0, 0, 1, 1)]}>
                  <Box modifiers={[background(chrome.laneOutline), paddingAll(1)]}>
                    <Column
                      horizontalAlignment="start"
                      modifiers={[background(chrome.laneFill), padding(2, 0, 2, 0)]}
                    >
                      {badge(
                        row.label,
                        food ? chrome.foodFill : chrome.workoutFill,
                        food ? chrome.foodInk : chrome.workoutInk,
                        10
                      )}
                      <Spacer modifiers={[height(2)]} />
                      {squares(row.levels, row.key)}
                    </Column>
                  </Box>
                </Box>
              ) : (
                <Column horizontalAlignment="start">
                  <Text style={{ fontSize: 11 }} color={palette.secondary} maxLines={1}>
                    {row.label}
                  </Text>
                  <Spacer modifiers={[height(2)]} />
                  {squares(row.levels, row.key)}
                </Column>
              )}
            </Column>
          );
        })}
      </Column>
    </Column>
  );

  const body =
    props.state === 'stale' ? (
      <Column
        verticalArrangement="center"
        horizontalAlignment="start"
        modifiers={[fillMaxSize(), paddingAll(12)]}
      >
        <Text style={{ fontSize: 11, fontWeight: 'bold' }} color={palette.accent}>
          {props.title}
        </Text>
        <Spacer modifiers={[height(2)]} />
        <Text style={{ fontSize: 13, fontWeight: 'bold' }} color={palette.text} maxLines={2}>
          {props.refreshMessage}
        </Text>
      </Column>
    ) : (
      readyBody
    );

  return (
    <Button
      colors={{
        containerColor: showWallpaper ? '#00000000' : palette.background,
        contentColor: palette.text,
      }}
      modifiers={[fillMaxSize()]}
    >
      {body}
    </Button>
  );
}

export default createWidget('ActivityHeatmap', ActivityHeatmapWidget, INITIAL_ACTIVITY_SNAPSHOT);
