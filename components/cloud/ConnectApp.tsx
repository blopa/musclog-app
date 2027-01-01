import * as Clipboard from 'expo-clipboard';
import { Copy, Plug } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { TextInput } from 'platework/src/components/TextInput';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useSnackbar } from '@/context/SnackbarContext';
import { assistantAddress } from '@/services/cloud/cloudAccount';
import { CONNECT_WINDOW_MINUTES, MAX_APP_ADDRESS_LENGTH } from '@/utils/cloud/apiContract';
import { inBackground } from '@/utils/inBackground';

type ConnectAppProps = {
  isOpen: boolean;
  isBusy: boolean;
  onConnect: (address: string) => void;
};

function ConnectAddress() {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const address = assistantAddress();
  const copyAddress = async () => {
    await Clipboard.setStringAsync(address);
    showSnackbar('success', t('cloud.assistants.copied'));
  };

  return (
    <>
      <Text className="text-sm text-text-secondary">
        {t('cloud.assistants.howTo', { count: CONNECT_WINDOW_MINUTES })}
      </Text>
      <Text selectable className="text-base font-semibold text-text-primary">
        {address}
      </Text>
      <Button
        label={t('cloud.assistants.copyAddress')}
        icon={Copy}
        variant="outline"
        width="full"
        onPress={() => inBackground(copyAddress(), 'cloud.copyAddress')}
      />
    </>
  );
}

export function ConnectApp({ isOpen, isBusy, onConnect }: ConnectAppProps) {
  const { t } = useTranslation();
  const [appAddress, setAppAddress] = useState('');

  return (
    <View className="gap-3 px-1">
      {isOpen ? (
        <ConnectAddress />
      ) : (
        <>
          <Text className="text-sm text-text-secondary">{t('cloud.assistants.intro')}</Text>
          <TextInput
            label={t('cloud.assistants.otherAddress')}
            value={appAddress}
            onChangeText={setAppAddress}
            placeholder={t('cloud.assistants.otherAddressPlaceholder')}
            autoCapitalize="none"
            inputMode="url"
            maxLength={MAX_APP_ADDRESS_LENGTH}
          />
          <Text className="text-sm text-text-secondary">
            {t('cloud.assistants.otherAddressHint')}
          </Text>
          <Button
            label={t('cloud.assistants.connect')}
            icon={Plug}
            variant="outline"
            width="full"
            disabled={isBusy}
            onPress={() => onConnect(appAddress)}
          />
        </>
      )}
    </View>
  );
}
