import { Box, Button, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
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

// Launchers clip every widget to their own rounded shape. A plated skin leaves the slot see-through
// and draws its card far enough inside that the clip only ever cuts empty pixels. Glance has no
// weights or rotation: rows are sized from the slot, and tilted stickers arrive as pictures.
// Android redraws the stored snapshot without running the app, so expiry is checked here.
function BalanceScoresWidget(
  props: BalanceWidgetSnapshot,
  environment?: WidgetEnvironment & {
    widgetWidthDp?: number;
    widgetHeightDp?: number;
    fontScale?: number;
  }
) {
  'widget';
  const { palette } = props;
  const tiles = palette.scoreTiles!;
  const edges = palette.retro?.scoreTiles;
  const card = palette.retro?.card;
  const now = Date.now();
  const expired = props.rows.length > 0 && props.rows.every((row) => row.expiresAt <= now);
  const rows: BalanceWidgetRow[] = props.rows.map((row) =>
    row.expiresAt > now
      ? row
      : {
          ...row,
          kind: 'note' as const,
          score: '',
          caption: props.refreshMessage,
          sticker: undefined,
        }
  );

  const measured = (value: number | undefined, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
  const clipInset = 5;
  const chrome = card ? 2 * clipInset + card.plateOffset + 2 * card.outlineWidth : 0;
  const innerWidth = measured(environment?.widgetWidthDp, 146) - chrome;
  const innerHeight = measured(environment?.widgetHeightDp, 96) - chrome;

  const alone = rows.length === 1;
  const rowHeight = alone
    ? innerHeight
    : Math.floor((innerHeight - tiles.dividerWidth) / Math.max(1, rows.length));
  const face = alone ? { width: 52, height: 40, font: 28 } : { width: 36, height: 26, font: 19 };
  const paddingStart = alone ? 12 : 10;
  const paddingEnd = 6;
  const gap = 8;
  const contentWidth = innerWidth - paddingStart - paddingEnd;
  // Launchers cut text that does not fit without a trace, so sizes come from a width estimate that
  // errs wide. Text is laid out in dp here and handed over in sp.
  const fontScale = environment?.fontScale || 1;
  const textScale = Math.min(fontScale, 1.3);
  // Android pads a Text above its first line and below its last, once for the whole block.
  const heightOf = (lines: number, size: number) => (lines * 1.18 + 0.16) * size;
  const widthOf = (text: string, bold: boolean) => {
    let width = 0;
    for (const letter of text) {
      if (/[iljtfrI1 .,:'’ıîíìľł|-]/.test(letter)) {
        width += 0.4;
      } else if (/[mwMWжшщюмфыЖШЩЮМФЫ]/.test(letter)) {
        width += 0.9;
      } else {
        width += letter === letter.toLowerCase() ? 0.59 : 0.71;
      }
    }

    return width * (bold ? 1.05 : 1);
  };

  const linesOf = (text: string, bold: boolean, size: number, available: number) => {
    let lines = 1;
    let used = 0;
    for (const word of text.split(' ')) {
      const wordWidth = widthOf(word, bold) * size;
      if (wordWidth > available) {
        return Infinity;
      }

      const next = used === 0 ? wordWidth : used + 0.4 * size + wordWidth;
      if (next > available) {
        lines += 1;
        used = wordWidth;
      } else {
        used = next;
      }
    }

    return lines;
  };

  const fit = (
    text: string,
    bold: boolean,
    base: number,
    smallest: number,
    maxLines: number,
    availableWidth: number,
    availableHeight: number
  ) => {
    for (let size = base * textScale; size >= smallest; size -= 0.5) {
      const lines = linesOf(text, bold, size, availableWidth);
      if (lines <= maxLines && heightOf(lines, size) <= availableHeight) {
        return { size, lines };
      }
    }

    return null;
  };

  const naturalSize = (row: BalanceWidgetRow) =>
    row.sticker ?? {
      width: row.score.length > 2 ? face.width + 12 : face.width,
      height: face.height,
    };
  const widest = Math.max(...rows.map((row) => naturalSize(row).width), 1);
  const tallest = Math.max(...rows.map((row) => naturalSize(row).height), 1);
  const largestLabel = alone ? 15 : 13;

  // A lone score keeps its name beside it while the name fits at a comfortable size; a longer name
  // moves above both. Either way the text keeps a share of the width and the sticker gives way.
  const textShare = alone ? Math.min(62, contentWidth * 0.45) : contentWidth * 0.58;
  const widthScale = Math.min(1, (contentWidth - gap - textShare) / widest);
  const besideWidth = contentWidth - gap - widest * widthScale;
  const heading =
    alone && !fit(rows[0].label, true, largestLabel, 13 * textScale, 1, besideWidth, rowHeight)
      ? fit(rows[0].label, true, largestLabel, 6, 1, contentWidth, rowHeight)
      : null;
  const stickerRoom = Math.floor(rowHeight - (heading ? heightOf(1, heading.size) + 8 : 2));
  const scale = Math.min(widthScale, stickerRoom / tallest);
  const stickerWidth = Math.ceil(widest * scale);
  const textWidth = contentWidth - gap - stickerWidth;

  const flatSticker = (row: BalanceWidgetRow) => {
    const scored = row.kind === 'score';
    const faceWidth = Math.floor(naturalSize(row).width * scale);
    const faceHeight = Math.floor(face.height * scale);
    const outline = edges?.outlineWidth ?? 0;
    const outlineColor = scored ? edges?.scoreOutline : edges?.noteOutline;
    const fill = scored ? tiles.scoreFill : tiles.noteFill;

    return (
      <Box
        modifiers={[
          size(faceWidth, faceHeight),
          background(outlineColor ?? fill),
          cornerRadius(6),
          paddingAll(outline),
        ]}
      >
        <Box
          contentAlignment="center"
          modifiers={[
            size(faceWidth - 2 * outline, faceHeight - 2 * outline),
            background(fill),
            cornerRadius(edges ? 4 : 6),
          ]}
        >
          <Text
            style={{ fontSize: ((face.font - 2) * scale) / fontScale, fontWeight: 'bold' }}
            color={scored ? tiles.scoreInk : tiles.noteInk}
            maxLines={1}
          >
            {scored ? row.score : '–'}
          </Text>
        </Box>
      </Box>
    );
  };

  const scoreRow = (row: BalanceWidgetRow) => {
    const label = fit(row.label, true, largestLabel, 6, 1, textWidth, rowHeight) ?? {
      size: 6,
      lines: 1,
    };
    const caption = fit(
      row.caption,
      false,
      alone ? 12 : 11,
      8.5,
      alone ? 3 : 2,
      textWidth,
      heading ? stickerRoom : rowHeight - heightOf(1, label.size) - 1
    );

    const pair = (
      <Row
        key={row.key}
        verticalAlignment="center"
        modifiers={
          heading
            ? [height(stickerRoom)]
            : [fillMaxWidth(), height(rowHeight), padding(paddingStart, 0, paddingEnd, 0)]
        }
      >
        <Box contentAlignment="center" modifiers={[width(stickerWidth), fillMaxHeight()]}>
          {row.sticker ? (
            <Image
              source={{ uri: row.sticker.uri }}
              contentDescription={row.accessibilityLabel}
              modifiers={[
                size(Math.floor(row.sticker.width * scale), Math.floor(row.sticker.height * scale)),
              ]}
            />
          ) : (
            flatSticker(row)
          )}
        </Box>
        <Spacer modifiers={[width(gap)]} />
        <Column verticalArrangement="center" horizontalAlignment="start">
          {heading ? null : (
            <Text
              style={{ fontSize: label.size / fontScale, fontWeight: 'bold' }}
              color={palette.text}
              maxLines={1}
            >
              {row.label}
            </Text>
          )}
          {caption ? (
            <Text
              style={{ fontSize: caption.size / fontScale }}
              color={palette.secondary}
              maxLines={caption.lines}
            >
              {row.caption}
            </Text>
          ) : null}
        </Column>
      </Row>
    );

    return heading ? (
      <Column
        key={row.key}
        verticalArrangement="center"
        horizontalAlignment="start"
        modifiers={[fillMaxSize(), padding(paddingStart, 0, paddingEnd, 0)]}
      >
        <Text
          style={{ fontSize: heading.size / fontScale, fontWeight: 'bold' }}
          color={palette.text}
          maxLines={1}
        >
          {row.label}
        </Text>
        <Spacer modifiers={[height(2)]} />
        {pair}
      </Column>
    ) : (
      pair
    );
  };

  const message = expired ? props.refreshMessage : props.message;
  const titleSize = 11 * textScale;
  const messageRoom = innerHeight - 12;
  const fitMessage = (available: number) =>
    fit(message, true, 13, 8.5, 3, contentWidth - 4, available);
  const titledMessage = fitMessage(messageRoom - heightOf(1, titleSize) - 2);
  const shownMessage = titledMessage ?? fitMessage(messageRoom) ?? { size: 8, lines: 3 };

  const body =
    props.state !== 'ready' || expired ? (
      <Column
        verticalArrangement="center"
        horizontalAlignment="start"
        modifiers={[fillMaxSize(), padding(12, 6, 10, 6)]}
      >
        {titledMessage ? (
          <Text
            style={{ fontSize: titleSize / fontScale, fontWeight: 'bold' }}
            color={palette.accent}
          >
            {props.title}
          </Text>
        ) : null}
        <Spacer modifiers={[height(2)]} />
        <Text
          style={{ fontSize: shownMessage.size / fontScale, fontWeight: 'bold' }}
          color={palette.text}
          maxLines={shownMessage.lines}
        >
          {message}
        </Text>
      </Column>
    ) : (
      <Column verticalArrangement="center" modifiers={[fillMaxSize()]}>
        {rows.flatMap((row, index) =>
          index === 0
            ? [scoreRow(row)]
            : [
                <Box
                  key={`${row.key}-divider`}
                  modifiers={[
                    fillMaxWidth(),
                    height(tiles.dividerWidth),
                    background(tiles.divider),
                  ]}
                />,
                scoreRow(row),
              ]
        )}
      </Column>
    );

  if (!card) {
    return (
      <Button
        colors={{ containerColor: palette.background, contentColor: palette.text }}
        modifiers={[fillMaxSize()]}
      >
        {body}
      </Button>
    );
  }

  const near = clipInset;
  const far = clipInset + card.plateOffset;

  return (
    <Button
      colors={{ containerColor: '#00000000', contentColor: palette.text }}
      modifiers={[fillMaxSize()]}
    >
      <Box modifiers={[fillMaxSize()]}>
        <Box modifiers={[fillMaxSize(), padding(far, far, near, near)]}>
          <Box modifiers={[fillMaxSize(), background(card.plate), cornerRadius(12)]} />
        </Box>
        <Box modifiers={[fillMaxSize(), padding(near, near, far, far)]}>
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
    </Button>
  );
}

export default createWidget('BalanceScores', BalanceScoresWidget, INITIAL_BALANCE_SNAPSHOT);
