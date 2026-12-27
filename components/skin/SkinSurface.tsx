import { type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';
import { DecorLayer } from '@/components/skin/DecorLayer';
import type { DecorPlacement } from '@/components/skin/decorTypes';
import { FlexRules } from '@/components/skin/FlexRules';
import { RestoredInkContext } from '@/context/RestoredInkContext';
import { SurfaceColorProvider } from '@/context/SurfaceColorContext';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type PlatedSkin, type PlateSize, type Skin, type ToneName } from '@/utils/skin';
import { buildSlab } from '@/utils/slabPath';

type SurfaceSize = { width: number; height: number };

export type SkinSurfaceProps = {
  tone?: ToneName;
  plateTone?: ToneName;
  plate?: PlateSize | 'none';
  reservePlate?: PlateSize;
  outline?: 'regular' | 'strong' | 'none';
  outlineColor?: string;
  tier?: 'rect' | 'slab';
  cutScale?: number;
  radius?: number;
  seed?: string | number;
  press?: SharedValue<number>;
  decor?: DecorPlacement[];
  className?: string;
  faceClassName?: string;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  constrainContent?: boolean;
  faceRules?: 'strict' | 'compatibility';
  testID?: string;
  children?: ReactNode;
};

type PlatedSurfaceProps = SkinSurfaceProps & { skin: PlatedSkin };

const DEFAULT_RADIUS = 12;
const DEFAULT_SEED = 'slab';
const fillParent = StyleSheet.absoluteFill;
// react-native-web leaves <input> and <svg> content unpositioned, which CSS paints under any
// absolute sibling unless that sibling is pushed below them.
const behindContent = StyleSheet.flatten([fillParent, { zIndex: -1 }]);

function PlatedSurface({
  skin,
  tone: toneName = 'dark',
  plateTone,
  plate = 'md',
  reservePlate,
  outline = 'regular',
  outlineColor,
  tier = 'rect',
  cutScale = 1,
  radius = DEFAULT_RADIUS,
  seed = DEFAULT_SEED,
  press,
  decor,
  className,
  faceClassName,
  style,
  faceStyle,
  constrainContent = false,
  faceRules = 'compatibility',
  testID,
  children,
}: PlatedSurfaceProps) {
  const tone = skin.tones[toneName];
  const offset = plate === 'none' ? 0 : skin.plateOffset[plate];
  const reservedOffset = plate === 'none' && reservePlate ? skin.plateOffset[reservePlate] : offset;
  const outlineWidth = outline === 'none' ? 0 : skin.outline[outline];
  const plateFill = plateTone ? skin.tones[plateTone].fill : tone.plate;
  const travel = offset * skin.pressTravel;
  const inheritedInk = useContext(RestoredInkContext);
  const restoredInk = toneName === 'dark' ? inheritedInk : null;
  const [size, setSize] = useState<SurfaceSize | null>(null);

  const idle = useSharedValue(0);
  const progress = press ?? idle;
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.get() * travel }, { translateY: progress.get() * travel }],
  }));

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((current) =>
      current && current.width === width && current.height === height ? current : { width, height }
    );
  }, []);

  const slab = useMemo(
    () =>
      tier === 'slab' && size
        ? buildSlab({
            width: size.width,
            height: size.height,
            chamfer: skin.cut.chamfer * cutScale,
            slant: skin.cut.slant * cutScale,
            jitter: skin.cut.jitter * cutScale,
            seed,
            inset: outlineWidth / 2,
          })
        : null,
    [cutScale, outlineWidth, seed, size, skin.cut, tier]
  );

  const rectStyle: ViewStyle = {
    borderColor: outlineColor ?? tone.outline,
    borderRadius: radius,
    borderWidth: outlineWidth,
  };
  const drawn = slab && size;

  return (
    <FlexRules mode={constrainContent ? 'compatibility' : 'strict'}>
      <View
        className={className}
        style={[{ paddingBottom: reservedOffset, paddingRight: reservedOffset }, style]}
        testID={testID}
      >
        {offset > 0 && !drawn ? (
          <View
            pointerEvents="none"
            style={[
              fillParent,
              rectStyle,
              {
                backgroundColor: plateFill,
                borderColor: plateFill,
                bottom: 0,
                left: offset,
                right: 0,
                top: offset,
              },
            ]}
          />
        ) : null}
        {offset > 0 && drawn ? (
          <Svg
            {...DECORATIVE_SVG_PROPS}
            pointerEvents="none"
            width={size.width}
            height={size.height}
            viewBox={`0 0 ${size.width} ${size.height}`}
            style={{ left: offset, position: 'absolute', top: offset }}
          >
            <Path
              d={slab.path}
              fill={plateFill}
              stroke={plateFill}
              strokeWidth={outlineWidth}
              strokeLinejoin="round"
            />
          </Svg>
        ) : null}
        <Animated.View
          style={[{ flexGrow: 1 }, constrainContent && { flexShrink: 1, minHeight: 0 }, motion]}
        >
          <FlexRules mode={faceRules}>
            <View
              className={faceClassName}
              onLayout={tier === 'slab' ? onLayout : undefined}
              style={[
                { flexGrow: 1 },
                constrainContent && { flexShrink: 1, minHeight: 0 },
                drawn ? null : { backgroundColor: tone.fill, ...rectStyle },
                faceStyle,
                restoredInk,
              ]}
            >
              {drawn ? (
                <Svg
                  {...DECORATIVE_SVG_PROPS}
                  pointerEvents="none"
                  width={size.width}
                  height={size.height}
                  viewBox={`0 0 ${size.width} ${size.height}`}
                  style={behindContent}
                >
                  <Path
                    d={slab.path}
                    fill={tone.fill}
                    stroke={outlineColor ?? tone.outline}
                    strokeWidth={outlineWidth}
                    strokeLinejoin="round"
                  />
                </Svg>
              ) : null}
              {decor ? <DecorLayer placements={decor} /> : null}
              <SurfaceColorProvider color={tone.fill}>
                {restoredInk ? (
                  <RestoredInkContext.Provider value={null}>{children}</RestoredInkContext.Provider>
                ) : (
                  children
                )}
              </SurfaceColorProvider>
            </View>
          </FlexRules>
        </Animated.View>
      </View>
    </FlexRules>
  );
}

export function SkinSurface(props: SkinSurfaceProps) {
  const { skin } = useTheme();
  const { className, faceClassName, style, faceStyle, testID, children } = props;

  if (!isPlated(skin)) {
    return (
      <View className={className} style={style} testID={testID}>
        <View className={faceClassName} style={faceStyle}>
          {children}
        </View>
      </View>
    );
  }

  return <PlatedSurface {...props} skin={skin} />;
}

export function plateReserveStyle(skin: Skin, plate: PlateSize | 'none'): ViewStyle | undefined {
  if (!isPlated(skin) || plate === 'none') {
    return undefined;
  }

  const offset = skin.plateOffset[plate];

  return { paddingBottom: offset, paddingRight: offset };
}

export function PlateSlot({
  reserve = 'none',
  className,
  style,
  testID,
  children,
}: {
  reserve?: PlateSize | 'none';
  className?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children: ReactNode;
}) {
  const { skin } = useTheme();
  const reserved = plateReserveStyle(skin, reserve);

  return (
    <View className={className} style={[reserved, style]} testID={testID}>
      {children}
    </View>
  );
}
