export type CloudSimulation =
  'off' | 'on' | 'lapsed' | 'paused' | 'outdated' | 'phoneLimit' | 'otherSignIn' | 'noAccount';

export const readCloudSimulation = (): CloudSimulation | null => null;

export const startCloudSimulation = (_simulation: CloudSimulation): Promise<void> =>
  Promise.resolve();
