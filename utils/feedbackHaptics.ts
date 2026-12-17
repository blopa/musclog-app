import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const CELEBRATION_GAP_MS = 120;
const RECORD_GAP_MS = 110;

let hapticFeedbackEnabled = true;

export function setHapticFeedbackEnabled(enabled: boolean): void {
  hapticFeedbackEnabled = enabled;
}

export function isHapticFeedbackEnabled(): boolean {
  return hapticFeedbackEnabled;
}

type Generic = () => Promise<void>;

function canPlay(): boolean {
  return hapticFeedbackEnabled && Platform.OS !== 'web';
}

function play(generic: Generic, android?: Haptics.AndroidHaptics): void {
  if (!canPlay()) {
    return;
  }

  const attempt =
    Platform.OS === 'android' && android
      ? Haptics.performAndroidHapticsAsync(android).catch(generic)
      : generic();
  attempt.catch(() => {});
}

function later(delayMs: number, haptic: () => void): void {
  if (canPlay()) {
    setTimeout(haptic, delayMs);
  }
}

export function confirmHaptic(): void {
  play(
    () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    Haptics.AndroidHaptics.Confirm
  );
}

export function warningHaptic(): void {
  play(
    () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
    Haptics.AndroidHaptics.Long_Press
  );
}

export function errorHaptic(): void {
  play(
    () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
    Haptics.AndroidHaptics.Reject
  );
}

export function longPressHaptic(): void {
  play(
    () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
    Haptics.AndroidHaptics.Long_Press
  );
}

export function lightImpactHaptic(): void {
  play(
    () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
    Haptics.AndroidHaptics.Virtual_Key
  );
}

export function mediumImpactHaptic(): void {
  play(
    () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
    Haptics.AndroidHaptics.Context_Click
  );
}

function heavyImpactHaptic(): void {
  play(
    () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy),
    Haptics.AndroidHaptics.Long_Press
  );
}

export function selectionHaptic(): void {
  play(() => Haptics.selectionAsync(), Haptics.AndroidHaptics.Clock_Tick);
}

export function toggleHaptic(on: boolean): void {
  play(
    () => Haptics.selectionAsync(),
    on ? Haptics.AndroidHaptics.Toggle_On : Haptics.AndroidHaptics.Toggle_Off
  );
}

export function celebrationHaptic(): void {
  confirmHaptic();
  later(CELEBRATION_GAP_MS, mediumImpactHaptic);
}

export function recordHaptic(): void {
  confirmHaptic();
  later(RECORD_GAP_MS, heavyImpactHaptic);
  later(RECORD_GAP_MS * 2, heavyImpactHaptic);
}
