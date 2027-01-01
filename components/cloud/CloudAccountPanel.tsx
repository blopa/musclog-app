import * as Clipboard from 'expo-clipboard';
import {
  AlertTriangle,
  Copy,
  KeyRound,
  MessageSquare,
  Plug,
  Smartphone,
} from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { InfoCard } from 'platework/src/components/InfoCard';
import { ListGroup } from 'platework/src/components/ListGroup';
import { ListRow } from 'platework/src/components/ListRow';
import { TextButton } from 'platework/src/components/TextButton';
import { TextInput } from 'platework/src/components/TextInput';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { CloudActionRow } from '@/components/cloud/CloudActionRow';
import { providerName } from '@/components/cloud/cloudCopy';
import type { CloudDialog } from '@/components/cloud/cloudDialogs';
import { CloudSyncStatus } from '@/components/cloud/CloudSyncStatus';
import { useSnackbar } from '@/context/SnackbarContext';
import { useCloudDates } from '@/hooks/useCloudDates';
import { useTheme } from '@/hooks/useTheme';
import { assistantAddress } from '@/services/cloud/cloudAccount';
import {
  type CloudState,
  hasNewAccess,
  needsCloudConsent,
  needsCloudUpdate,
  saveCloudState,
} from '@/services/cloud/cloudState';
import { syncNow } from '@/services/cloud/cloudSync';
import {
  type CloudAccount,
  type CloudAssistant,
  type CloudPhone,
  type CloudSignInMethod,
  CONNECT_WINDOW_MINUTES,
  MAX_APP_ADDRESS_LENGTH,
} from '@/utils/cloud/apiContract';
import { inBackground } from '@/utils/inBackground';

type CloudAccountPanelProps = {
  state: CloudState;
  account: CloudAccount | undefined;
  isLoading: boolean;
  isBusy: boolean;
  offeredProviders: string[];
  isConnectOpen: boolean;
  appAddress: string;
  onChangeAppAddress: (address: string) => void;
  onConnectApp: () => void;
  onAsk: (dialog: CloudDialog) => void;
  onReviewConsent: () => void;
  onAddSignIn: () => void;
};

type AskProps = Pick<CloudAccountPanelProps, 'onAsk' | 'isBusy'>;

type AssistantsProps = AskProps &
  Pick<
    CloudAccountPanelProps,
    'isConnectOpen' | 'appAddress' | 'onChangeAppAddress' | 'onConnectApp'
  > & {
    assistants: CloudAssistant[];
    canConnect: boolean;
  };

function Phones({ phones, onAsk, isBusy }: AskProps & { phones: CloudPhone[] }) {
  const { t } = useTranslation();
  const { formatUtcDay } = useCloudDates();

  return (
    <ListGroup title={t('cloud.phones.title')}>
      {phones.map((phone) => (
        <CloudActionRow
          key={phone.id}
          icon={Smartphone}
          title={phone.label}
          subtitle={
            phone.is_this_phone
              ? t('cloud.phones.thisPhone')
              : t('cloud.phones.lastSeen', { date: formatUtcDay(phone.last_seen_day) })
          }
          action={
            phone.is_this_phone
              ? null
              : {
                  label: t('cloud.phones.remove'),
                  accessibilityLabel: t('cloud.phones.removeLabel', { phone: phone.label }),
                  tone: 'danger',
                  disabled: isBusy,
                  onPress: () => onAsk({ name: 'removePhone', phone }),
                }
          }
        />
      ))}
    </ListGroup>
  );
}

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

function Assistants({
  assistants,
  canConnect,
  isConnectOpen,
  appAddress,
  onChangeAppAddress,
  onConnectApp,
  onAsk,
  isBusy,
}: AssistantsProps) {
  const { t } = useTranslation();
  const { formatDay } = useCloudDates();

  return (
    <View className="gap-3">
      <ListGroup title={t('cloud.assistants.title')}>
        {assistants.length === 0 ? (
          <ListRow
            variant="grouped"
            icon={MessageSquare}
            title={t('cloud.assistants.none')}
            trailing={null}
          />
        ) : (
          assistants.map((assistant) => (
            <CloudActionRow
              key={assistant.id}
              icon={MessageSquare}
              title={assistant.name}
              subtitle={t('cloud.assistants.connectedOn', {
                date: formatDay(assistant.connected_at),
              })}
              action={{
                label: t('cloud.assistants.disconnect'),
                accessibilityLabel: t('cloud.assistants.disconnectLabel', {
                  assistant: assistant.name,
                }),
                tone: 'danger',
                disabled: isBusy,
                onPress: () => onAsk({ name: 'disconnect', assistant }),
              }}
            />
          ))
        )}
      </ListGroup>
      {canConnect ? (
        <View className="gap-3 px-1">
          {isConnectOpen ? (
            <ConnectAddress />
          ) : (
            <>
              <Text className="text-sm text-text-secondary">{t('cloud.assistants.intro')}</Text>
              <TextInput
                label={t('cloud.assistants.otherAddress')}
                value={appAddress}
                onChangeText={onChangeAppAddress}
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
                onPress={onConnectApp}
              />
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

function SignInMethods({
  methods,
  offeredProviders,
  onAsk,
  onAddSignIn,
  isBusy,
}: AskProps & {
  methods: CloudSignInMethod[];
  offeredProviders: string[];
  onAddSignIn: () => void;
}) {
  const { t } = useTranslation();
  const missing = offeredProviders.filter((id) => !methods.some((method) => method.id === id));

  return (
    <View className="gap-3">
      <ListGroup title={t('cloud.signIn.title')} footer={t('cloud.signIn.footer')}>
        {methods.map(({ id, removable }) => (
          <CloudActionRow
            key={id}
            icon={KeyRound}
            title={providerName(id)}
            subtitle={removable ? t('cloud.signIn.addedLater') : t('cloud.signIn.first')}
            action={
              removable
                ? {
                    label: t('cloud.signIn.remove'),
                    accessibilityLabel: t('cloud.signIn.removeLabel', {
                      provider: providerName(id),
                    }),
                    tone: 'danger',
                    disabled: isBusy,
                    onPress: () => onAsk({ name: 'removeSignIn', method: id }),
                  }
                : null
            }
          />
        ))}
      </ListGroup>
      {missing.length > 0 ? (
        <View className="px-1">
          <TextButton
            label={t('cloud.signIn.add', { provider: missing.map(providerName).join(', ') })}
            disabled={isBusy}
            onPress={onAddSignIn}
          />
        </View>
      ) : null}
    </View>
  );
}

function NewAccessNotice({ state }: { state: CloudState }) {
  const { t } = useTranslation();
  const dismiss = () => saveCloudState({ accessSeenAt: state.accessChangedAt });

  return (
    <View className="gap-2">
      <InfoCard
        variant="warning"
        icon={AlertTriangle}
        label={t('cloud.access.title')}
        message={t('cloud.access.body')}
        expandable={false}
      />
      <View className="px-1">
        <TextButton
          label={t('cloud.access.dismiss')}
          onPress={() => inBackground(dismiss(), 'cloud.accessSeen')}
        />
      </View>
    </View>
  );
}

function SyncOrNotice({
  state,
  account,
  isBusy,
  onReviewConsent,
}: Pick<CloudAccountPanelProps, 'state' | 'account' | 'isBusy' | 'onReviewConsent'>) {
  const { t } = useTranslation();

  if (needsCloudUpdate(state)) {
    return (
      <InfoCard
        variant="warning"
        icon={AlertTriangle}
        label={t('cloud.appUpdate.title')}
        message={t('cloud.appUpdate.body')}
        expandable={false}
      />
    );
  }

  if (needsCloudConsent(state)) {
    return (
      <View className="gap-3">
        <InfoCard
          variant="warning"
          icon={AlertTriangle}
          label={t('cloud.consentUpdate.title')}
          message={t('cloud.consentUpdate.body')}
          expandable={false}
        />
        <Button
          label={t('cloud.consentUpdate.cta')}
          variant="accent"
          width="full"
          disabled={isBusy}
          onPress={onReviewConsent}
        />
      </View>
    );
  }

  return (
    <CloudSyncStatus
      state={state}
      deletedOn={account?.deleted_on ?? null}
      onSync={() => inBackground(syncNow(), 'cloud.syncNow')}
    />
  );
}

export function CloudAccountPanel({
  state,
  account,
  isLoading,
  isBusy,
  offeredProviders,
  isConnectOpen,
  appAddress,
  onChangeAppAddress,
  onConnectApp,
  onAsk,
  onReviewConsent,
  onAddSignIn,
}: CloudAccountPanelProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const canConnect = !state.hasLapsed && !needsCloudConsent(state);

  return (
    <View className="gap-8">
      <SyncOrNotice
        state={state}
        account={account}
        isBusy={isBusy}
        onReviewConsent={onReviewConsent}
      />
      {hasNewAccess(state) ? <NewAccessNotice state={state} /> : null}
      {isLoading ? <ActivityIndicator color={colors.accent.primary} /> : null}
      {account ? (
        <>
          {state.hasLapsed && account.assistants.length === 0 ? null : (
            <Assistants
              assistants={account.assistants}
              canConnect={canConnect}
              isConnectOpen={isConnectOpen}
              appAddress={appAddress}
              onChangeAppAddress={onChangeAppAddress}
              onConnectApp={onConnectApp}
              onAsk={onAsk}
              isBusy={isBusy}
            />
          )}
          <Phones phones={account.phones} onAsk={onAsk} isBusy={isBusy} />
          <SignInMethods
            methods={account.sign_in_methods}
            offeredProviders={offeredProviders}
            onAsk={onAsk}
            onAddSignIn={onAddSignIn}
            isBusy={isBusy}
          />
        </>
      ) : null}
      <View className="gap-5">
        <Button
          label={t('cloud.turnOff.action')}
          variant="outline"
          width="full"
          disabled={isBusy}
          onPress={() => onAsk({ name: 'turnOff' })}
        />
        <TextButton
          label={t('cloud.delete.action')}
          tone="danger"
          align="center"
          disabled={isBusy}
          onPress={() => onAsk({ name: 'delete' })}
        />
      </View>
    </View>
  );
}
