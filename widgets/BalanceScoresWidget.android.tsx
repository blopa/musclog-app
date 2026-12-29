import { Box, Button, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxHeight,
  fillMaxSize,
  fillMaxWidth,
  height,
  padding,
  paddingAll,
  size,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import {
  type BalanceWidgetRow,
  type BalanceWidgetSnapshot,
  INITIAL_BALANCE_SNAPSHOT,
} from './balanceWidgetSnapshot';

// Glance has no weights or rotation: columns are sized from the slot width and stickers sit level.
// Android redraws the stored snapshot without running the app, so expiry is checked here.
function BalanceScoresWidget(
  props: BalanceWidgetSnapshot,
  environment?: WidgetEnvironment & { widgetWidthDp?: number }
) {
  'widget';
  const { palette } = props;
  const tiles = palette.scoreTiles!;
  const plated = palette.retro?.scoreTiles;
  const now = Date.now();
  const expired = props.rows.length > 0 && props.rows.every((row) => row.expiresAt <= now);
  const rows: BalanceWidgetRow[] = props.rows.map((row) =>
    row.expiresAt > now
      ? row
      : { ...row, kind: 'note' as const, score: '', caption: props.refreshMessage }
  );

  const measured = environment?.widgetWidthDp;
  const widgetWidth =
    typeof measured === 'number' && Number.isFinite(measured) && measured > 0
      ? Math.floor(measured)
      : 146;
  const columnWidth = Math.floor(
    (widgetWidth - tiles.dividerWidth * (rows.length - 1)) / Math.max(1, rows.length)
  );

  const fitSize = (text: string, available: number, base: number, smallest: number) => {
    const longest = text.split(' ').reduce((length, word) => Math.max(length, word.length), 1);

    return Math.max(smallest, Math.min(base, Math.floor(available / (longest * 0.6))));
  };

  const sticker = (row: BalanceWidgetRow) => {
    const scored = row.kind === 'score';
    const offset = plated ? plated.plateOffset : 0;
    const outline = plated ? plated.outlineWidth : 0;
    const faceWidth = scored ? 48 : Math.min(columnWidth - 4, 120) - offset;
    const faceHeight = scored ? 28 : 40;
    const fill = scored ? tiles.scoreFill : tiles.noteFill;
    const value = (
      <Text
        style={
          scored
            ? { fontSize: 20, fontWeight: 'bold', fontStyle: plated ? 'italic' : 'normal' }
            : {
                fontSize: fitSize(row.caption, faceWidth - 2 * outline, 10, 8),
                fontWeight: 'bold',
                textAlign: 'center',
              }
        }
        color={scored ? tiles.scoreInk : tiles.noteInk}
        maxLines={scored ? 1 : 3}
      >
        {scored ? row.score : row.caption}
      </Text>
    );

    if (!plated) {
      return (
        <Box
          contentAlignment="center"
          modifiers={[size(faceWidth, faceHeight), background(fill), cornerRadius(6)]}
        >
          {value}
        </Box>
      );
    }

    return (
      <Box modifiers={[size(faceWidth + offset, faceHeight + offset)]}>
        <Box modifiers={[padding(offset, offset, 0, 0)]}>
          <Box
            modifiers={[
              size(faceWidth, faceHeight),
              background(scored ? plated.scorePlate : plated.notePlate),
              cornerRadius(6),
            ]}
          />
        </Box>
        <Box
          modifiers={[
            size(faceWidth, faceHeight),
            background(scored ? plated.scoreOutline : plated.noteOutline),
            cornerRadius(6),
            paddingAll(plated.outlineWidth),
          ]}
        >
          <Box
            contentAlignment="center"
            modifiers={[
              size(faceWidth - 2 * plated.outlineWidth, faceHeight - 2 * plated.outlineWidth),
              background(fill),
              cornerRadius(4),
            ]}
          >
            {value}
          </Box>
        </Box>
      </Box>
    );
  };

  const column = (row: BalanceWidgetRow) => (
    <Column
      key={row.key}
      verticalArrangement="center"
      horizontalAlignment="center"
      modifiers={[width(columnWidth), fillMaxHeight()]}
    >
      <Box modifiers={[fillMaxWidth(), padding(6, 0, 2, 0)]}>
        <Text
          style={{ fontSize: fitSize(row.label, columnWidth - 8, 12, 9), fontWeight: 'bold' }}
          color={palette.text}
          maxLines={1}
        >
          {row.label}
        </Text>
      </Box>
      <Spacer modifiers={[height(2)]} />
      {sticker(row)}
      {row.kind === 'score' ? (
        <Text
          style={{ fontSize: fitSize(row.caption, columnWidth - 4, 10, 8), textAlign: 'center' }}
          color={palette.secondary}
          maxLines={3}
        >
          {row.caption}
        </Text>
      ) : null}
    </Column>
  );

  const body =
    props.state !== 'ready' || expired ? (
      <Column
        verticalArrangement="center"
        horizontalAlignment="start"
        modifiers={[fillMaxSize(), paddingAll(14)]}
      >
        <Text style={{ fontSize: 11, fontWeight: 'bold' }} color={palette.accent}>
          {props.title}
        </Text>
        <Spacer modifiers={[height(2)]} />
        <Text style={{ fontSize: 13, fontWeight: 'bold' }} color={palette.text} maxLines={2}>
          {expired ? props.refreshMessage : props.message}
        </Text>
      </Column>
    ) : (
      <Row verticalAlignment="center" modifiers={[fillMaxSize()]}>
        {rows.flatMap((row, index) =>
          index === 0
            ? [column(row)]
            : [
                <Box
                  key={`${row.key}-divider`}
                  modifiers={[
                    width(tiles.dividerWidth),
                    fillMaxHeight(),
                    background(tiles.divider),
                  ]}
                />,
                column(row),
              ]
        )}
      </Row>
    );

  return (
    <Button
      colors={{ containerColor: palette.background, contentColor: palette.text }}
      modifiers={[fillMaxSize()]}
    >
      {body}
    </Button>
  );
}

export default createWidget('BalanceScores', BalanceScoresWidget, INITIAL_BALANCE_SNAPSHOT);
