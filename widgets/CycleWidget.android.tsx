import { Box, Button, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxHeight,
  fillMaxSize,
  height,
  padding,
  paddingAll,
  size,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { type CycleWidgetSnapshot, INITIAL_CYCLE_SNAPSHOT } from './cycleWidgetSnapshot';

// Outside the `day` state this is only a quiet brand shortcut. The day is drawn like a lone score in
// the Balance widget. The root must stay a Button: it is the interaction target behind the deep link.
function CycleWidget(
  props: CycleWidgetSnapshot,
  environment?: WidgetEnvironment & {
    widgetWidthDp?: number;
    widgetHeightDp?: number;
    fontScale?: number;
  }
) {
  'widget';
  const { palette, sticker } = props;
  const tiles = palette.scoreTiles;
  const edges = palette.retro?.scoreTiles;
  const card = palette.retro?.card;
  const expired = props.expiresAt !== undefined && props.expiresAt <= Date.now();

  const measured = (value: number | undefined, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
  const clipInset = 5;
  const chrome = card ? 2 * clipInset + card.plateOffset + 2 * card.outlineWidth : 0;
  const innerWidth = measured(environment?.widgetWidthDp, 146) - chrome;
  const innerHeight = measured(environment?.widgetHeightDp, 96) - chrome;
  const fontScale = environment?.fontScale || 1;
  const textScale = Math.min(fontScale, 1.3);
  const sp = (dp: number) => dp / fontScale;

  let titleEms = 0;
  for (const letter of props.title) {
    if (/[MWmw]/.test(letter)) {
      titleEms += 0.9;
    } else {
      titleEms += /[ijlI ]/.test(letter) ? 0.4 : 0.64;
    }
  }

  const natural = sticker ?? { width: props.value.length > 2 ? 64 : 52, height: 40 };
  const textShare = Math.min(Math.max(62, titleEms * 15 * textScale), innerWidth * 0.5);
  const scale = Math.max(
    0.1,
    Math.min(1, (innerWidth - 26 - textShare) / natural.width, (innerHeight - 4) / natural.height)
  );
  const stickerWidth = Math.ceil(natural.width * scale);
  const titleSize = Math.min(
    15 * textScale,
    (innerWidth - 26 - stickerWidth) / Math.max(1, titleEms)
  );
  const description = `${props.title}: ${props.caption} ${props.value}`;

  const flatSticker = () => {
    const faceWidth = Math.floor(natural.width * scale);
    const faceHeight = Math.floor(natural.height * scale);
    const outline = edges?.outlineWidth ?? 0;
    const fill = tiles?.scoreFill ?? palette.accent;

    return (
      <Box
        modifiers={[
          size(faceWidth, faceHeight),
          background(edges?.scoreOutline ?? fill),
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
            style={{ fontSize: sp(26 * scale), fontWeight: 'bold' }}
            color={tiles?.scoreInk ?? palette.background}
            maxLines={1}
          >
            {props.value}
          </Text>
        </Box>
      </Box>
    );
  };

  const body =
    props.state === 'day' && !expired ? (
      <Row verticalAlignment="center" modifiers={[fillMaxSize(), padding(12, 0, 6, 0)]}>
        <Box contentAlignment="center" modifiers={[width(stickerWidth), fillMaxHeight()]}>
          {sticker ? (
            <Image
              source={{ uri: sticker.uri }}
              contentDescription={description}
              modifiers={[
                size(Math.floor(sticker.width * scale), Math.floor(sticker.height * scale)),
              ]}
            />
          ) : (
            flatSticker()
          )}
        </Box>
        <Spacer modifiers={[width(8)]} />
        <Column verticalArrangement="center" horizontalAlignment="start">
          <Text
            style={{ fontSize: sp(titleSize), fontWeight: 'bold' }}
            color={palette.text}
            maxLines={1}
          >
            {props.title}
          </Text>
          <Text style={{ fontSize: sp(12 * textScale) }} color={palette.secondary} maxLines={2}>
            {props.caption}
          </Text>
        </Column>
      </Row>
    ) : (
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
          {expired ? props.refreshMessage : props.caption}
        </Text>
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

export default createWidget('Cycle', CycleWidget, INITIAL_CYCLE_SNAPSHOT);
