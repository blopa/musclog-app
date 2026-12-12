import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { BootProgressBar } from '@/components/BootProgressBar';
import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';
import { LoggyFlexAnimated } from '@/components/loggy/animated/LoggyFlexAnimated';
import { useLoggyClock } from '@/components/loggy/useLoggyClock';
import { LOGGY_CLASSIC } from '@/constants/loggyTheme';
import { SPLASH_FADE_MS } from '@/constants/splash';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { darkColors } from '@/theme.tokens';

const SPLASH_SIZE = 240;
const SPLASH_BACKGROUND = '#0a0a0a';
const SPLASH_IMAGE = require('@/assets/splash-loggy.png');

// Coordinates in the 1024px native PNG. Keep the wordmark in the original bitmap
// at the same position while replacing the still mascot with its vector pose.
const SCALE = SPLASH_SIZE / 1024;
const WORDMARK_TOP = 698 * SCALE;
const LOGGY_FRAME = {
  left: 302 * SCALE,
  top: 172 * SCALE,
  width: 420 * SCALE,
  height: 525 * SCALE,
};

function SplashFlex() {
  const { Art, animation } = LoggyFlexAnimated;
  const clock = useLoggyClock(animation.loopMs);

  return (
    <View pointerEvents="none" style={{ position: 'absolute', ...LOGGY_FRAME }}>
      <Art
        {...DECORATIVE_SVG_PROPS}
        clock={clock}
        colors={LOGGY_CLASSIC}
        width={LOGGY_FRAME.width}
        height={LOGGY_FRAME.height}
      />
    </View>
  );
}

export function SplashLoading() {
  useKeepScreenAwake('splash-loading');
  const reducedMotion = useReducedMotion();
  const [imageReady, setImageReady] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (!imageReady) {
      return;
    }

    // Let the OS finish fading out over the matching still before starting motion.
    const timer = setTimeout(() => setRevealed(true), SPLASH_FADE_MS);
    return () => clearTimeout(timer);
  }, [imageReady]);

  const animate = revealed && !reducedMotion;
  const cropTop = animate ? WORDMARK_TOP : 0;

  return (
    <View
      style={{
        flex: 1,
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: SPLASH_BACKGROUND,
      }}
    >
      <View style={{ width: SPLASH_SIZE, height: SPLASH_SIZE }}>
        <View
          style={{
            position: 'absolute',
            top: cropTop,
            left: 0,
            right: 0,
            bottom: 0,
            overflow: 'hidden',
          }}
        >
          <Image
            source={SPLASH_IMAGE}
            style={{ position: 'absolute', top: -cropTop, width: SPLASH_SIZE, height: SPLASH_SIZE }}
            resizeMode="contain"
            fadeDuration={0}
            onLoadEnd={() => setImageReady(true)}
          />
        </View>
        {animate ? <SplashFlex /> : null}
        {revealed ? (
          <ActivityIndicator
            size="small"
            color={darkColors.brandPrimary}
            style={{ position: 'absolute', top: SPLASH_SIZE, alignSelf: 'center' }}
          />
        ) : null}
      </View>
      <BootProgressBar palette={darkColors} />
    </View>
  );
}
