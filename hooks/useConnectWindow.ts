import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useEffect } from 'react';

import { useCloudAccount } from '@/hooks/useCloudAccount';
import { CONNECT_WINDOW_MINUTES } from '@/utils/cloud/apiContract';
import { connectionKeys, hasNewConnection } from '@/utils/cloudConnections';

const CONNECTION_POLL_MS = 5_000;

export function useConnectWindow(visible: boolean, isOn: boolean) {
  const account = useCloudAccount(visible && isOn);
  const [knownConnections, setKnownConnections] = useKeyedState<string[] | null>(
    (previous) =>
      visible && previous?.value && !hasNewConnection(account.data, previous.value)
        ? previous.value
        : null,
    [visible, account.data]
  );
  const isConnectOpen = knownConnections !== null;
  useCloudAccount(visible && isOn && isConnectOpen, CONNECTION_POLL_MS);

  useEffect(() => {
    if (!knownConnections) {
      return undefined;
    }

    const timer = setTimeout(() => setKnownConnections(null), CONNECT_WINDOW_MINUTES * 60_000);

    return () => clearTimeout(timer);
  }, [knownConnections, setKnownConnections]);

  return {
    account,
    isConnectOpen,
    openConnect: () => setKnownConnections(connectionKeys(account.data)),
  };
}
