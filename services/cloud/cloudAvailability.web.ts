import { readCloudSimulation } from './cloudSimulation';

export const isCloudAvailable = (): boolean => readCloudSimulation() !== null;
