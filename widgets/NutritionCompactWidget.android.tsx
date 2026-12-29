import {
  Box,
  Button,
  CircularProgressIndicator,
  Column,
  LinearProgressIndicator,
  Row,
  Spacer,
  Text,
} from '@expo/ui/jetpack-compose';
import {
  fillMaxSize,
  fillMaxWidth,
  height,
  paddingAll,
  size,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { INITIAL_NUTRITION_SNAPSHOT, type NutritionWidgetSnapshot } from './widgetSnapshot';

// The 2×1 version of the Nutrition widget. Half the width leaves no room for the macro names, so
// each bar is marked with the Home card's short name in the macro's colour. The ring takes
// what the slot's height allows without squeezing the macro column. Launchers cut text that does
// not fit, so sizes are worked out in dp for the slot and handed over in sp. The root must stay a
// Button: it is the interaction target the native provider turns into the deep link.
function NutritionCompactWidget(
  props: NutritionWidgetSnapshot,
  environment?: WidgetEnvironment & {
    widgetWidthDp?: number;
    widgetHeightDp?: number;
    fontScale?: number;
  }
) {
  'widget';
  const { palette } = props;
  const { retro } = palette;

  const measured = (value: number | undefined, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
  const slotWidth = measured(environment?.widgetWidthDp, 146);
  const slotHeight = measured(environment?.widgetHeightDp, 96);
  const fontScale = environment?.fontScale || 1;
  const textScale = Math.min(fontScale, 1.3);
  const sp = (dp: number) => dp / fontScale;

  const padding = 8;
  const gap = 8;
  const dateSize = 11 * textScale;
  const dateHeight = Math.ceil(dateSize * 1.3);
  const ringSize = Math.max(
    40,
    Math.floor(
      Math.min(
        64,
        slotHeight - 2 * padding - dateHeight - 2,
        (slotWidth - 2 * padding - gap) * 0.46
      )
    )
  );

  // Digits are about 0.6 of the type size in the widget's bold face, spaces and punctuation less.
  const fitSize = (text: string, base: number, available: number) => {
    let ems = 0;
    for (const letter of text) {
      ems += /[ .,/:’']/.test(letter) ? 0.34 : 0.62;
    }

    return Math.min(base * textScale, available / Math.max(1, ems));
  };

  // The ring's inner edge is about 0.83 of its box.
  const inside = ringSize * 0.76;
  const caloriesSize = fitSize(props.calories, 17, inside);
  const targetSize = fitSize(props.calorieTarget, 9, inside + 2);

  const roomPerMacro = (slotHeight - 2 * padding) / 3;
  const valueSize = Math.min(12 * textScale, Math.max(9, (roomPerMacro - 7) / 1.3));

  const body =
    props.state === 'stale' ? (
      <Column
        verticalArrangement="center"
        horizontalAlignment="start"
        modifiers={[fillMaxSize(), paddingAll(12)]}
      >
        <Text style={{ fontSize: 11, fontWeight: 'bold' }} color={palette.accent}>
          {props.dateLabel}
        </Text>
        <Spacer modifiers={[height(2)]} />
        <Text style={{ fontSize: 13, fontWeight: 'bold' }} color={palette.text} maxLines={3}>
          {props.refreshMessage}
        </Text>
      </Column>
    ) : (
      <Row
        verticalAlignment="center"
        horizontalArrangement="start"
        modifiers={[fillMaxSize(), paddingAll(padding)]}
      >
        <Column
          verticalArrangement="center"
          horizontalAlignment="center"
          modifiers={[width(ringSize)]}
        >
          <Text
            style={{ fontSize: sp(dateSize), fontWeight: 'bold' }}
            color={palette.secondary}
            maxLines={1}
          >
            {props.dateLabel}
          </Text>
          <Spacer modifiers={[height(2)]} />
          <Box contentAlignment="center" modifiers={[size(ringSize, ringSize)]}>
            <CircularProgressIndicator
              progress={props.calorieProgress}
              color={palette.accent}
              trackColor={palette.track}
              modifiers={[size(ringSize, ringSize)]}
            />
            <Column verticalArrangement="center" horizontalAlignment="center">
              <Text
                style={{
                  fontSize: sp(caloriesSize),
                  fontWeight: 'bold',
                  textAlign: 'center',
                  fontStyle: retro ? 'italic' : 'normal',
                }}
                color={palette.text}
                maxLines={1}
              >
                {props.calories}
              </Text>
              <Text
                style={{ fontSize: sp(targetSize), textAlign: 'center' }}
                color={palette.secondary}
                maxLines={1}
              >
                {props.calorieTarget}
              </Text>
            </Column>
          </Box>
        </Column>
        <Spacer modifiers={[width(gap)]} />
        <Column
          verticalArrangement="center"
          horizontalAlignment="start"
          modifiers={[fillMaxWidth()]}
        >
          {props.macros.map((macro, index) => (
            <Column key={macro.label} modifiers={[fillMaxWidth()]}>
              {index > 0 ? <Spacer modifiers={[height(3)]} /> : null}
              <Box contentAlignment="centerStart" modifiers={[fillMaxWidth()]}>
                <Text
                  style={{ fontSize: sp(valueSize), fontWeight: 'bold' }}
                  color={macro.color}
                  maxLines={1}
                >
                  {macro.shortLabel}
                </Text>
                <Row horizontalArrangement="end" modifiers={[fillMaxWidth()]}>
                  <Text
                    style={{ fontSize: sp(valueSize), fontWeight: 'bold' }}
                    color={palette.text}
                    maxLines={1}
                  >
                    {macro.value}
                  </Text>
                </Row>
              </Box>
              <Spacer modifiers={[height(1)]} />
              <LinearProgressIndicator
                progress={macro.progress}
                color={macro.color}
                trackColor={palette.track}
                modifiers={[fillMaxWidth(), height(4)]}
              />
            </Column>
          ))}
        </Column>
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

export default createWidget('NutritionCompact', NutritionCompactWidget, INITIAL_NUTRITION_SNAPSHOT);
