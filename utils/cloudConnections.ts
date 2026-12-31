import type { CloudAccount, CloudAssistant } from '@/utils/cloud/apiContract';

const connectionKey = ({ id, connected_at }: CloudAssistant): string => `${id}:${connected_at}`;

export const connectionKeys = (account: CloudAccount | undefined): string[] =>
  account?.assistants.map(connectionKey) ?? [];

export const hasNewConnection = (account: CloudAccount | undefined, known: string[]): boolean =>
  connectionKeys(account).some((key) => !known.includes(key));
