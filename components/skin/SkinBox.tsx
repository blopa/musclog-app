import { vars } from 'nativewind';
import { type ReactNode, useMemo } from 'react';
import {
  Platform,
  Pressable,
  type PressableProps,
  StyleSheet,
  TouchableOpacity,
  type TouchableOpacityProps,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { FlexRules } from '@/components/skin/FlexRules';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { RestoredInkContext } from '@/context/RestoredInkContext';
import { SurfaceColorProvider } from '@/context/SurfaceColorContext';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { createRuntimeCssVariables, darkCssVariables } from '@/theme.tokens';
import { isPlated } from '@/utils/skin';
import {
  SKIN_BOX_TONES,
  type SkinBoxTone,
  skinBoxVariables,
  splitSkinClasses,
  splitSkinStyle,
} from '@/utils/skinBox';

export function useSkinInk(tone: SkinBoxTone): string | null;
export function useSkinInk(tone: SkinBoxTone, fallback: string): string;
export function useSkinInk(tone: SkinBoxTone, fallback?: string): string | null {
  const { skin } = useTheme();

  if (!isPlated(skin) || tone === 'neutral') {
    return fallback ?? null;
  }

  return skin.tones[SKIN_BOX_TONES[tone]].ink;
}

type PlatedFaceProps = {
  tone: SkinBoxTone;
  className: string;
  style: ViewStyle;
  children: ReactNode;
};

function PlatedFace({ tone, className, style, children }: PlatedFaceProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const palette = skin.tones[SKIN_BOX_TONES[tone]];
  const ink = tone === 'neutral' ? null : palette.ink;
  const fill = palette.fill;
  const { colors } = theme;
  const inks = useMemo(() => {
    if (!ink || !fill) {
      return null;
    }

    const web = Platform.OS === 'web';
    const toStyle = (map: object): ViewStyle => vars(map as Record<`--${string}`, string>);

    return {
      box: toStyle(
        skinBoxVariables(darkCssVariables, {
          ink,
          fill,
          web,
          isAccentSurface: tone === 'primary',
        })
      ),
      restored: toStyle(createRuntimeCssVariables(colors, { web })),
    };
  }, [colors, fill, ink, tone]);

  return (
    <SurfaceColorProvider color={fill}>
      <FlexRules mode="compatibility">
        <View className={className} style={[{ flexGrow: 1 }, inks?.box, style]}>
          {inks ? (
            <RestoredInkContext.Provider value={inks.restored}>
              {children}
            </RestoredInkContext.Provider>
          ) : (
            children
          )}
        </View>
      </FlexRules>
    </SurfaceColorProvider>
  );
}

type SkinBoxProps = ViewProps & {
  className?: string;
  tone?: SkinBoxTone;
  nested?: boolean;
};

export function SkinBox({
  tone = 'neutral',
  nested = false,
  className,
  style,
  children,
  testID,
  ...rest
}: SkinBoxProps) {
  const theme = useTheme();

  if (!isPlated(theme.skin)) {
    return (
      <View {...rest} className={className} style={style} testID={testID}>
        {children}
      </View>
    );
  }

  const classes = splitSkinClasses(className);
  const styles = splitSkinStyle(StyleSheet.flatten(style) as ViewStyle | undefined);

  return (
    <FlexRules mode="strict">
      <View {...rest} className={classes.outer} style={styles.outer} testID={testID}>
        <SkinSurface
          tone={SKIN_BOX_TONES[tone]}
          plate={nested ? 'none' : 'sm'}
          tier="rect"
          radius={theme.borderRadius.control}
          faceRules="strict"
          style={{ flexGrow: 1 }}
        >
          <PlatedFace tone={tone} className={classes.inner} style={styles.inner}>
            {children}
          </PlatedFace>
        </SkinSurface>
      </View>
    </FlexRules>
  );
}

type SkinPressableProps = Omit<PressableProps, 'children' | 'style'> & {
  as?: 'touchable';
  activeOpacity?: TouchableOpacityProps['activeOpacity'];
  className?: string;
  platedClassName?: string;
  style?: PressableProps['style'];
  tone?: SkinBoxTone;
  nested?: boolean;
  children?: ReactNode;
};

export function SkinPressable({
  as,
  activeOpacity,
  tone = 'neutral',
  nested = false,
  className,
  platedClassName,
  style,
  children,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: SkinPressableProps) {
  const theme = useTheme();
  const press = usePressTravel();

  if (!isPlated(theme.skin)) {
    if (as === 'touchable') {
      return (
        <TouchableOpacity
          {...(rest as TouchableOpacityProps)}
          activeOpacity={activeOpacity}
          className={className}
          style={style as TouchableOpacityProps['style']}
          disabled={disabled ?? undefined}
          onPressIn={onPressIn ?? undefined}
          onPressOut={onPressOut ?? undefined}
        >
          {children}
        </TouchableOpacity>
      );
    }

    return (
      <Pressable
        {...rest}
        className={className}
        style={style}
        disabled={disabled}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
      >
        {children}
      </Pressable>
    );
  }

  const classes = splitSkinClasses(platedClassName ?? className);
  const resting = typeof style === 'function' ? style({ pressed: false }) : style;
  const styles = splitSkinStyle(StyleSheet.flatten(resting) as ViewStyle | undefined);
  const plated = !nested && !disabled;

  return (
    <FlexRules mode="strict">
      <Pressable
        {...rest}
        android_ripple={undefined}
        unstable_pressDelay={undefined}
        className={classes.outer}
        style={styles.outer}
        disabled={disabled}
        onPressIn={(event) => {
          press.onPressIn();
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          press.onPressOut();
          onPressOut?.(event);
        }}
      >
        <SkinSurface
          tone={SKIN_BOX_TONES[tone]}
          plate={plated ? 'sm' : 'none'}
          tier="rect"
          radius={theme.borderRadius.control}
          faceRules="strict"
          press={plated ? press.progress : undefined}
          style={{ flexGrow: 1 }}
        >
          <PlatedFace tone={tone} className={classes.inner} style={styles.inner}>
            {children}
          </PlatedFace>
        </SkinSurface>
      </Pressable>
    </FlexRules>
  );
}
