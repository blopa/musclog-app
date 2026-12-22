import { Text, View } from 'react-native';

import { Chip } from '@/components/theme/Chip';

import { setDeviceChoice, useDeviceChoice } from './deviceChoice';
import { DEVICE_PRESETS, deviceSize, FIT_DEVICE_ID } from './storyFrame';

export function DevicePicker() {
  const choice = useDeviceChoice();
  const size = deviceSize(choice);

  return (
    <View style={{ gap: 8 }}>
      <Text className="text-sm text-text-primary">
        {size ? `Device ${size.width}×${size.height}` : 'Device'}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip
          label="Fit window"
          selected={choice.deviceId === FIT_DEVICE_ID}
          onPress={() => setDeviceChoice({ ...choice, deviceId: FIT_DEVICE_ID })}
        />
        {DEVICE_PRESETS.map((preset) => (
          <Chip
            key={preset.id}
            label={`${preset.label} ${preset.width}×${preset.height}`}
            selected={choice.deviceId === preset.id}
            onPress={() => setDeviceChoice({ ...choice, deviceId: preset.id })}
          />
        ))}
        <Chip
          label="Rotate"
          role="checkbox"
          selected={choice.landscape}
          disabled={!size}
          onPress={() => setDeviceChoice({ ...choice, landscape: !choice.landscape })}
        />
      </View>
    </View>
  );
}
