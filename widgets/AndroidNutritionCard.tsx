import {
  Box,
  Button,
  Column,
  Image,
  LinearProgressIndicator,
  Row,
  Spacer,
  Text,
} from '@expo/ui/jetpack-compose';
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
import type { WidgetEnvironment } from 'expo-widgets';

import type { NutritionWidgetSnapshot } from './widgetSnapshot';

// Both Nutrition widgets draw this: the calorie total as the Balance widget's sticker, then a bar
// per macro. A slot too narrow for the macro names uses the Home card's short ones in the macro's
// colour. The widget runtime has no weights, so the calorie column has a fixed width and the macro
// column, as the Row's last child, fills what is left. Launchers cut text that does not fit, so
// sizes are worked out in dp for the slot and handed over in sp. The root stays a Button because it
// is the interaction target behind the deep link.
export function AndroidNutritionCard(
  props: NutritionWidgetSnapshot,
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
  const slotWidth = measured(environment?.widgetWidthDp, 146);
  const compact = slotWidth < 240;
  const innerWidth = slotWidth - chrome;
  const innerHeight = measured(environment?.widgetHeightDp, 96) - chrome;
  const fontScale = environment?.fontScale || 1;
  const textScale = Math.min(fontScale, 1.3);
  const sp = (dp: number) => dp / fontScale;

  // Digits are about 0.6 of the type size in the widget's bold face, spaces and punctuation less.
  const fitSize = (text: string, base: number, available: number) => {
    let ems = 0;
    for (const letter of text) {
      ems += /[ .,/:’']/.test(letter) ? 0.34 : 0.62;
    }

    return Math.min(base * textScale, available / Math.max(1, ems));
  };

  const padX = card ? 7 : 9;
  const padY = card ? 2 : 4;
  const gap = compact ? 8 : 12;
  const contentWidth = innerWidth - 2 * padX - gap;
  const columnWidth = compact
    ? Math.max(44, Math.floor(contentWidth * 0.54))
    : Math.min(100, Math.max(64, Math.floor(contentWidth * 0.28)));

  const barThickness = 3;
  const barHeight = card ? barThickness + 4 : 4;
  const bar = (progress: number, color: string) =>
    card ? (
      <Box modifiers={[fillMaxWidth()]}>
        <Box modifiers={[fillMaxWidth(), padding(2, 2, 0, 0)]}>
          <Box
            modifiers={[
              fillMaxWidth(),
              height(barThickness + 2),
              background(card.plate),
              cornerRadius(3),
            ]}
          />
        </Box>
        <Box modifiers={[fillMaxWidth(), padding(0, 0, 2, 2)]}>
          <Box
            modifiers={[fillMaxWidth(), background(card.outline), cornerRadius(3), paddingAll(1)]}
          >
            <LinearProgressIndicator
              progress={progress}
              color={color}
              trackColor={card.fill}
              modifiers={[fillMaxWidth(), height(barThickness)]}
            />
          </Box>
        </Box>
      </Box>
    ) : (
      <LinearProgressIndicator
        progress={progress}
        color={color}
        trackColor={palette.track}
        modifiers={[fillMaxWidth(), height(barHeight)]}
      />
    );

  const dateSize = 11 * textScale;
  const targetSize = fitSize(props.calorieTarget, 10, columnWidth);
  const lineHeight = 1.34;
  const textHeight = Math.ceil(dateSize * lineHeight) + Math.ceil(targetSize * lineHeight);
  const figureRoom = innerHeight - 2 * padY - textHeight;
  const showCalorieBar = figureRoom - barHeight - 2 >= 26;
  const stickerRoom = figureRoom - (showCalorieBar ? barHeight + 2 : 0);

  const hidden = props.calories === '—';
  const figure = hidden ? '–' : props.calories;
  const natural = sticker ?? { width: Math.max(52, figure.length * 17 + 14), height: 40 };
  const scale = Math.max(
    0.1,
    Math.min(1, columnWidth / natural.width, stickerRoom / natural.height)
  );
  const description = `${props.calories} ${props.calorieTarget}`;

  const flatSticker = () => {
    const faceWidth = Math.floor(natural.width * scale);
    const faceHeight = Math.floor(natural.height * scale);
    const outline = edges?.outlineWidth ?? 0;
    const outlineColor = hidden ? edges?.noteOutline : edges?.scoreOutline;
    const fill = (hidden ? tiles?.noteFill : tiles?.scoreFill) ?? palette.accent;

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
            style={{ fontSize: sp(26 * scale), fontWeight: 'bold' }}
            color={(hidden ? tiles?.noteInk : tiles?.scoreInk) ?? palette.background}
            maxLines={1}
          >
            {figure}
          </Text>
        </Box>
      </Box>
    );
  };

  const macroSize = Math.min(
    13 * textScale,
    Math.max(9, Math.floor((innerHeight - 2 * padY) / 3 - barHeight - 1) / lineHeight)
  );

  const body =
    props.state === 'stale' || expired ? (
      <Column
        verticalArrangement="center"
        horizontalAlignment="start"
        modifiers={[fillMaxSize(), padding(12, 6, 10, 6)]}
      >
        <Text style={{ fontSize: sp(11 * textScale), fontWeight: 'bold' }} color={palette.accent}>
          {props.dateLabel}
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
      <Row
        verticalAlignment="center"
        horizontalArrangement="start"
        modifiers={[fillMaxSize(), padding(padX, padY, padX, padY)]}
      >
        <Column
          verticalArrangement="center"
          horizontalAlignment="center"
          modifiers={[width(columnWidth)]}
        >
          <Text
            style={{ fontSize: sp(dateSize), fontWeight: 'bold' }}
            color={palette.text}
            maxLines={1}
          >
            {props.dateLabel}
          </Text>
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
          <Text
            style={{ fontSize: sp(targetSize), textAlign: 'center' }}
            color={palette.secondary}
            maxLines={1}
          >
            {props.calorieTarget}
          </Text>
          {showCalorieBar ? <Spacer modifiers={[height(2)]} /> : null}
          {showCalorieBar ? bar(props.calorieProgress, palette.accent) : null}
        </Column>
        <Spacer modifiers={[width(gap)]} />
        <Column
          verticalArrangement="center"
          horizontalAlignment="start"
          modifiers={[fillMaxWidth()]}
        >
          {props.macros.map((macro) => (
            <Column key={macro.label} modifiers={[fillMaxWidth()]}>
              <Box contentAlignment="centerStart" modifiers={[fillMaxWidth()]}>
                <Text
                  style={{ fontSize: sp(macroSize), fontWeight: 'bold' }}
                  color={compact ? macro.color : palette.text}
                  maxLines={1}
                >
                  {compact ? macro.shortLabel : macro.label}
                </Text>
                <Row horizontalArrangement="end" modifiers={[fillMaxWidth()]}>
                  <Text
                    style={{ fontSize: sp(macroSize), fontWeight: 'bold' }}
                    color={palette.text}
                    maxLines={1}
                  >
                    {macro.value}
                  </Text>
                </Row>
              </Box>
              <Spacer modifiers={[height(1)]} />
              {bar(macro.progress, macro.color)}
            </Column>
          ))}
        </Column>
      </Row>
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
