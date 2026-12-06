import { Platform } from 'react-native';

import {
  createSimulatedTransport,
  isSimulationScenario,
  type SimulationScenario,
} from './simulatedTransport';
import type { SensorTransport } from './types';
import { witMotionTransport } from './witMotionTransport';

export const SENSOR_SIMULATION_STORAGE_KEY = 'musclog_sensor_simulation';

let override: SensorTransport | null = null;
let simulated: SensorTransport | null = null;

function simulationAllowed(): boolean {
  return __DEV__ || (Platform.OS === 'web' && process.env.EXPO_PUBLIC_SCREENSHOT_MODE === '1');
}

function storedWebScenario(): SimulationScenario | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }

  try {
    const value = window.localStorage.getItem(SENSOR_SIMULATION_STORAGE_KEY);
    return isSimulationScenario(value) ? value : null;
  } catch {
    return null;
  }
}

export function simulateSensors(scenario: SimulationScenario | null): void {
  if (simulationAllowed()) {
    override = scenario ? createSimulatedTransport(scenario) : null;
  }
}

export function setSensorTransport(transport: SensorTransport | null): void {
  override = transport;
  simulated = null;
}

export function getSensorTransport(): SensorTransport {
  if (override) {
    return override;
  }

  const scenario = simulationAllowed() ? storedWebScenario() : null;
  if (!scenario) {
    return witMotionTransport;
  }

  simulated ??= createSimulatedTransport(scenario);
  return simulated;
}

export function areSensorsSupportedHere(): boolean {
  return (
    Platform.OS !== 'web' ||
    override !== null ||
    (simulationAllowed() && storedWebScenario() !== null)
  );
}
