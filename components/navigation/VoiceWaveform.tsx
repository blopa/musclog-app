import { useEffect, useState } from 'react';
import { View } from 'react-native';

import {
  appendWaveformSample,
  silentWaveform,
  type VoiceLevelMeter,
  WAVEFORM_TICK_MS,
} from '@/utils/voiceLevel';

export const VOICE_WAVEFORM_HEIGHT = 88;

const BAR_REST_HEIGHT = 6;

const BAR_GAP = 4;

const MAX_WIDTH = 320;

type VoiceWaveformProps = {
  level: VoiceLevelMeter;
  running: boolean;
  color: string;
};

export function VoiceWaveform({ level, running, color }: VoiceWaveformProps) {
  const [bars, setBars] = useState(silentWaveform);

  useEffect(() => {
    if (!running) {
      return;
    }

    const timer = setInterval(() => {
      setBars((current) => appendWaveformSample(current, level.sample()));
    }, WAVEFORM_TICK_MS);

    return () => clearInterval(timer);
  }, [level, running]);

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      className="w-full flex-row items-center"
      style={{ maxWidth: MAX_WIDTH, height: VOICE_WAVEFORM_HEIGHT, gap: BAR_GAP }}
    >
      {bars.map((value, index) => (
        <View
          key={index}
          className="flex-1 rounded-full"
          style={{
            height: BAR_REST_HEIGHT + value * (VOICE_WAVEFORM_HEIGHT - BAR_REST_HEIGHT),
            backgroundColor: color,
          }}
        />
      ))}
    </View>
  );
}
