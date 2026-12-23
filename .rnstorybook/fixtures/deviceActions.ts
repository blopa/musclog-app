import { action } from 'storybook/actions';

// Simulated device interactions: no permission prompts, external intents,
// purchases, notifications, clipboard contents or files from the actual device.
const record = action('Device action (preview only)');
let clipboard = '';
export async function getStringAsync() {
  return clipboard;
}

export async function setStringAsync(value: string) {
  clipboard = value;
  return true;
}

export async function hasStringAsync() {
  return !!clipboard;
}

export async function isAvailableAsync() {
  return false;
}

export async function shareAsync(uri: string) {
  record('share', uri);
}

export async function getDocumentAsync() {
  record('document picker');
  return { canceled: true, assets: null };
}

export async function launchImageLibraryAsync() {
  record('gallery');
  return { canceled: true, assets: null };
}

export async function launchCameraAsync() {
  record('camera');
  return { canceled: true, assets: null };
}

const denied = { status: 'denied', granted: false, canAskAgain: false, expires: 'never' };
export async function requestMediaLibraryPermissionsAsync() {
  return denied;
}

export async function getMediaLibraryPermissionsAsync() {
  return denied;
}

export async function requestCameraPermissionsAsync() {
  return denied;
}

export async function getCameraPermissionsAsync() {
  return denied;
}

export async function requestPermissionsAsync() {
  return denied;
}

export async function getPermissionsAsync() {
  return denied;
}

export async function authenticateAsync() {
  return { success: false, error: 'user_cancel' };
}

export async function hasHardwareAsync() {
  return false;
}

export async function isEnrolledAsync() {
  return false;
}

export async function supportedAuthenticationTypesAsync() {
  return [];
}

export async function getEnrolledLevelAsync() {
  return 0;
}

export async function cancelAuthenticate() {}

export const AuthenticationType = { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 };
export const SecurityLevel = { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 };
export async function requestReview() {
  record('review');
}

export async function hasAction() {
  return false;
}

export async function printAsync() {
  record('print');
}

export async function printToFileAsync() {
  record('print file');
  return { uri: 'storybook://print/demo.pdf', numberOfPages: 1 };
}

export async function scheduleNotificationAsync() {
  return 'storybook-notification';
}

export async function cancelScheduledNotificationAsync() {}

export async function cancelAllScheduledNotificationsAsync() {}

export async function getAllScheduledNotificationsAsync() {
  return [];
}

export async function dismissAllNotificationsAsync() {}

export async function dismissNotificationAsync() {}

export async function getPresentedNotificationsAsync() {
  return [];
}

export function setNotificationHandler() {}

export async function setNotificationChannelAsync() {
  return null;
}

export async function getNotificationChannelsAsync() {
  return [];
}

export function addNotificationResponseReceivedListener() {
  return { remove() {} };
}

export function addNotificationReceivedListener() {
  return { remove() {} };
}

export async function getLastNotificationResponseAsync() {
  return null;
}

export const AndroidImportance = { NONE: 0, MIN: 1, LOW: 2, DEFAULT: 3, HIGH: 4, MAX: 5 };
export const AndroidNotificationVisibility = { SECRET: -1, PRIVATE: 0, PUBLIC: 1 };
export const SchedulableTriggerInputTypes = {
  DATE: 'date',
  TIME_INTERVAL: 'timeInterval',
  DAILY: 'daily',
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  YEARLY: 'yearly',
};
