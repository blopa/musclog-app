import type { CnfInstallRecord } from '@/utils/cnf/cnfInstall';

export type CnfInstalledDataset = { record: CnfInstallRecord; text: string };

export type CnfStorage = {
  readRecord(): Promise<CnfInstallRecord | null>;
  readInstalled(): Promise<CnfInstalledDataset | null>;
  writeInstalled(record: CnfInstallRecord, text: string): Promise<void>;
  remove(): Promise<void>;
};
