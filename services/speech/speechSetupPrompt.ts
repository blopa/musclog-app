import AsyncStorage from '@react-native-async-storage/async-storage';

import { SPEECH_SETUP_PROMPT_SEEN } from '@/constants/misc';
import { createListeners } from '@/utils/createListeners';
import { handleError } from '@/utils/handleError';

export type SpeechSetupSource = 'offer' | 'microphone';

export type SpeechSetupView = { kind: 'closed' } | { kind: 'dialog'; source: SpeechSetupSource };

const CLOSED: SpeechSetupView = { kind: 'closed' };

let view: SpeechSetupView = CLOSED;

const { subscribe, notify } = createListeners();

export const subscribeSpeechSetupPrompt = subscribe;

export function getSpeechSetupView(): SpeechSetupView {
  return view;
}

function show(next: SpeechSetupView): void {
  view = next;
  notify();
}

export function openSpeechSetup(source: SpeechSetupSource): void {
  if (view.kind === 'closed') {
    show({ kind: 'dialog', source });
  }
}

export function closeSpeechSetup(): void {
  if (view.kind !== 'closed') {
    show(CLOSED);
  }
}

export async function hasSeenSpeechSetupOffer(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(SPEECH_SETUP_PROMPT_SEEN)) !== null;
  } catch (error) {
    void handleError(error, 'speech.setupOfferRead', { showSnackbar: false });

    return true;
  }
}

export async function markSpeechSetupOfferSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(SPEECH_SETUP_PROMPT_SEEN, '1');
  } catch (error) {
    void handleError(error, 'speech.setupOfferWrite', { showSnackbar: false });
  }
}

export function resetSpeechSetupPromptForTests(): void {
  view = CLOSED;
}
