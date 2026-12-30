import { Box, Button, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  padding,
  paddingAll,
  size,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { type ActivityWidgetSnapshot, INITIAL_ACTIVITY_SNAPSHOT } from './activityWidgetSnapshot';

// The 2×1 launcher slot wraps each source into two lines of 15, one source above the other with the
// Balance widget's divider between them. Glance allows at most 10 children per container and no
// weights for shrinking, so a line has three groups of five fixed cells. The root Button remains the
// whole-widget deep-link target.
function ActivityHeatmapWidget(
  props: ActivityWidgetSnapshot,
  environment?: WidgetEnvironment & {
    widgetWidthDp?: number;
    widgetHeightDp?: number;
    fontScale?: number;
  }
) {
  'widget';
  const { palette } = props;
  const tiles = palette.scoreTiles;
  const card = palette.retro?.card;
  const plated = palette.retro?.activity;
  const groupSize = 5;
  const squaresPerRow = 15;

  const dayCount = props.rows[0]?.levels.length ?? 0;
  let missedDays = 0;
  if (props.expiresAt !== undefined) {
    const midnight = new Date(props.expiresAt);
    while (missedDays < dayCount && midnight.getTime() <= Date.now()) {
      midnight.setDate(midnight.getDate() + 1);
      missedDays += 1;
    }
  }

  const measured = (value: number | undefined, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
  const clipInset = 5;
  const chrome = card ? 2 * clipInset + card.plateOffset + 2 * card.outlineWidth : 0;
  const slotWidth = measured(environment?.widgetWidthDp, 146);
  const innerWidth = slotWidth - chrome;
  const innerHeight = measured(environment?.widgetHeightDp, 96) - chrome;
  const fontScale = environment?.fontScale || 1;
  const textScale = Math.min(fontScale, 1.3);
  const sp = (dp: number) => dp / fontScale;

  // Round widths down in dp and reserve four extra dp for native pixel rounding across the
  // individual cells.
  const gutter = slotWidth >= 176 ? 8 : 4;
  const gap = slotWidth < 176 ? 1 : 2;
  const cellBudget = Math.max(
    squaresPerRow * 3,
    innerWidth - 2 * gutter - 4 - (squaresPerRow - 1) * gap
  );
  const cellWidth = Math.floor(cellBudget / squaresPerRow);
  const extraCells = cellBudget % squaresPerRow;
  const blockWidth = cellBudget + (squaresPerRow - 1) * gap;

  const labelSize = 11 * textScale;
  const periodSize = 9 * textScale;
  const labelHeight = Math.ceil(labelSize * 1.34);
  const dividerWidth = tiles?.dividerWidth ?? 1;
  const rowSpacing = 2;
  const fixedHeight = 2 * (labelHeight + 3) + dividerWidth + 2 * rowSpacing;
  const cellHeight = Math.max(
    4,
    Math.min(plated ? 8 : 9, Math.floor((innerHeight - fixedHeight) / 4))
  );

  const widthOf = (text: string) => {
    let ems = 0;
    for (const letter of text) {
      ems += /[iljtfrI1 .,'’-]/.test(letter) ? 0.4 : 0.64;
    }

    return ems;
  };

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
                    size(cell, cellHeight),
                    background(plated?.cellEdge ?? props.levelColors[level]),
                    cornerRadius(plated ? 1 : 2),
                  ]}
                >
                  {plated ? (
                    <Box
                      modifiers={[
                        size(cell - 1, cellHeight - 2),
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
                      modifiers={[width(gap)]}
                    />,
                    square,
                  ];
            })}
          </Row>
        ))}
      </Row>
    );
  };

  const source = (row: ActivityWidgetSnapshot['rows'][number], withPeriod: boolean) => {
    const top: number[] = [];
    const bottom: number[] = [];
    row.levels
      .slice(missedDays)
      .concat(Array(missedDays).fill(0))
      .forEach((level, index) => (index % 2 === 0 ? top : bottom).push(level));
    const periodFits =
      withPeriod &&
      widthOf(row.label) * labelSize + widthOf(props.title) * periodSize + 8 <= blockWidth;

    return (
      <Column key={row.key} horizontalAlignment="start">
        <Box contentAlignment="centerStart" modifiers={[width(blockWidth)]}>
          <Text
            style={{ fontSize: sp(labelSize), fontWeight: 'bold' }}
            color={palette.text}
            maxLines={1}
          >
            {row.label}
          </Text>
          {periodFits ? (
            <Row horizontalArrangement="end" modifiers={[fillMaxWidth()]}>
              <Text style={{ fontSize: sp(periodSize) }} color={palette.secondary} maxLines={1}>
                {props.title}
              </Text>
            </Row>
          ) : null}
        </Box>
        <Spacer modifiers={[height(1)]} />
        {squareRow(top.slice(0, squaresPerRow), `${row.key}-a`)}
        <Spacer modifiers={[height(2)]} />
        {squareRow(bottom.slice(0, squaresPerRow), `${row.key}-b`)}
      </Column>
    );
  };

  const body =
    props.state === 'stale' ? (
      <Column
        verticalArrangement="center"
        horizontalAlignment="start"
        modifiers={[fillMaxSize(), padding(12, 6, 10, 6)]}
      >
        <Text style={{ fontSize: sp(11 * textScale), fontWeight: 'bold' }} color={palette.accent}>
          {props.title}
        </Text>
        <Spacer modifiers={[height(2)]} />
        <Text
          style={{ fontSize: sp(13 * textScale), fontWeight: 'bold' }}
          color={palette.text}
          maxLines={3}
        >
          {props.refreshMessage}
        </Text>
      </Column>
    ) : (
      <Column verticalArrangement="center" horizontalAlignment="center" modifiers={[fillMaxSize()]}>
        {props.rows.flatMap((row, index) =>
          index === 0
            ? [source(row, true)]
            : [
                <Spacer key={`${row.key}-above`} modifiers={[height(rowSpacing)]} />,
                <Box
                  key={`${row.key}-divider`}
                  modifiers={[
                    fillMaxWidth(),
                    height(dividerWidth),
                    background(tiles?.divider ?? palette.track),
                  ]}
                />,
                <Spacer key={`${row.key}-below`} modifiers={[height(rowSpacing)]} />,
                source(row, false),
              ]
        )}
      </Column>
    );

  const far = clipInset + (card?.plateOffset ?? 0);

  return (
    <Button
      colors={{
        containerColor: card ? '#00000000' : palette.background,
        contentColor: palette.text,
      }}
      modifiers={[fillMaxSize()]}
    >
      {card ? (
        <Box modifiers={[fillMaxSize()]}>
          <Box modifiers={[fillMaxSize(), padding(far, far, clipInset, clipInset)]}>
            <Box modifiers={[fillMaxSize(), background(card.plate), cornerRadius(12)]} />
          </Box>
          <Box modifiers={[fillMaxSize(), padding(clipInset, clipInset, far, far)]}>
            <Box
              modifiers={[
                fillMaxSize(),
                background(card.outline),
                cornerRadius(12),
                paddingAll(card.outlineWidth),
              ]}
            >
              <Box modifiers={[fillMaxSize(), background(card.fill), cornerRadius(10)]}>{body}</Box>
            </Box>
          </Box>
        </Box>
      ) : (
        body
      )}
    </Button>
  );
}

export default createWidget('ActivityHeatmap', ActivityHeatmapWidget, INITIAL_ACTIVITY_SNAPSHOT);
