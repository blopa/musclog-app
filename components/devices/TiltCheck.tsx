import { Button } from 'platework/src/components/Button';
import { TextButton } from 'platework/src/components/TextButton';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { sensorLink } from '@/services/devices/sensorLink';
import { addTiltSample, hasTilted, tiltDot, type TiltState } from '@/utils/devices/tiltCheck';

const DOT_SIZE = 28;
const DOT_TRAVEL_PERCENT = 38;

type TiltCheckProps = {
  advertisedName: string;
  saving: boolean;
  onConfirm: () => void;
  onReject: () => void;
};

export function TiltCheck({ advertisedName, saving, onConfirm, onReject }: TiltCheckProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [tilt, setTilt] = useState<TiltState>(null);

  useEffect(
    () =>
      sensorLink.onBatch((batch) => {
        const { angle } = batch.liveData;
        if (angle) {
          setTilt((previous) => addTiltSample(previous, angle));
        }
      }),
    []
  );

  const dot = tiltDot(tilt);
  const moved = hasTilted(tilt);

  return (
    <View className="gap-5">
      <View className="gap-2">
        <Text accessibilityRole="header" className="text-2xl font-bold text-text-primary">
          {t('devices.setup.tiltTitle')}
        </Text>
        <Text className="text-base text-text-secondary">{t('devices.setup.tiltBody')}</Text>
        <Text className="text-sm text-text-secondary">{advertisedName}</Text>
      </View>
      <SkinBox
        nested
        accessibilityLabel={t('devices.setup.tiltPadLabel')}
        className="aspect-square w-full max-w-[220px] self-center rounded-card border border-border-light bg-bg-tint"
      >
        <View
          style={{
            position: 'absolute',
            left: `${50 + dot.x * DOT_TRAVEL_PERCENT}%`,
            top: `${50 + dot.y * DOT_TRAVEL_PERCENT}%`,
            width: DOT_SIZE,
            height: DOT_SIZE,
            marginLeft: -DOT_SIZE / 2,
            marginTop: -DOT_SIZE / 2,
            borderRadius: DOT_SIZE / 2,
            backgroundColor: moved ? theme.colors.status.success : theme.colors.accent.primary,
          }}
        />
      </SkinBox>
      <Text
        accessibilityLiveRegion="polite"
        className="text-center text-base font-semibold text-text-primary"
      >
        {moved ? t('devices.setup.tiltMoved') : t('devices.setup.tiltWaiting')}
      </Text>
      <Button
        label={t('devices.setup.confirm')}
        width="full"
        disabled={!moved}
        loading={saving}
        onPress={onConfirm}
        testID="device-setup-confirm"
      />
      <TextButton
        label={t('devices.setup.reject')}
        tone="muted"
        align="center"
        onPress={onReject}
      />
    </View>
  );
}
