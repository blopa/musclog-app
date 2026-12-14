import { useLocalSearchParams } from 'expo-router';
import { Ban, Dumbbell } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { SetupFlow } from '@/components/devices/SetupFlow';
import { SetupMessage } from '@/components/devices/SetupMessage';
import { ScreenLayout } from '@/components/ScreenLayout';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';
import { useBluetoothSupport } from '@/hooks/useBluetoothSupport';
import { useIsWorkoutUsingSensor } from '@/hooks/useSensorLink';
import { useTheme } from '@/hooks/useTheme';

export default function AddDeviceScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { replace } = useLocalSearchParams<{ replace?: string }>();
  const workoutRunning = useIsWorkoutUsingSensor();
  const supported = useBluetoothSupport();

  const renderContent = () => {
    if (supported === null) {
      return <ThemedActivityIndicator color={theme.colors.accent.primary} />;
    }

    if (!supported) {
      return <SetupMessage icon={Ban} title={t('devices.unsupported')} />;
    }

    if (workoutRunning) {
      return <SetupMessage icon={Dumbbell} title={t('devices.setup.workoutRunning')} />;
    }

    return <SetupFlow replaceId={replace} />;
  };

  return (
    <ScreenLayout>
      <ScreenHeader title={t('devices.setup.title')} />
      <KeyboardAwareScrollView bottomOffset={16} keyboardShouldPersistTaps="handled">
        <View className="p-5 pb-10">{renderContent()}</View>
      </KeyboardAwareScrollView>
    </ScreenLayout>
  );
}
