import { Linking } from 'react-native';

import { type LinkOwner, sensorLink } from './sensorLink';
import { getSensorTransport } from './transport';

/** The only way a screen connects: asks for access first, because the link itself never prompts. */
export async function connectSensor(owner: LinkOwner, deviceId: string): Promise<void> {
  const transport = getSensorTransport();
  const access = await transport.readAccess();
  if (access === 'notDetermined' || access === 'denied') {
    await transport.requestAccess();
  } else if (access === 'blocked') {
    await Linking.openSettings();
  }

  sensorLink.connect(owner, deviceId);
}

export function canTurnOnBluetooth(): boolean {
  return getSensorTransport().requestEnableAdapter !== undefined;
}

export async function turnOnBluetooth(): Promise<void> {
  await getSensorTransport().requestEnableAdapter?.();
}
