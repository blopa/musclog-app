import AsyncStorage from '@react-native-async-storage/async-storage';

import { SPEECH_SETUP_PROMPT_SEEN } from '@/constants/misc';
import {
  closeSpeechSetup,
  getSpeechSetupView,
  hasSeenSpeechSetupOffer,
  markSpeechSetupOfferSeen,
  openSpeechSetup,
  resetSpeechSetupPromptForTests,
  subscribeSpeechSetupPrompt,
} from '@/services/speech/speechSetupPrompt';
import { handleError } from '@/utils/handleError';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

jest.mock('@/utils/handleError', () => ({
  handleError: jest.fn(() => Promise.resolve()),
}));

const storage = AsyncStorage as unknown as {
  getItem: jest.Mock;
  setItem: jest.Mock;
};

describe('speechSetupPrompt', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetSpeechSetupPromptForTests();
  });

  describe('view', () => {
    it('starts closed', () => {
      expect(getSpeechSetupView()).toEqual({ kind: 'closed' });
    });

    it('opens a dialog with its source', () => {
      openSpeechSetup('microphone');

      expect(getSpeechSetupView()).toEqual({ kind: 'dialog', source: 'microphone' });
    });

    it('keeps the first source and notifies once when opened while open', () => {
      const listener = jest.fn();
      subscribeSpeechSetupPrompt(listener);

      openSpeechSetup('offer');
      openSpeechSetup('microphone');

      expect(getSpeechSetupView()).toEqual({ kind: 'dialog', source: 'offer' });
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('closes and notifies once, and is a no-op when already closed', () => {
      const listener = jest.fn();
      subscribeSpeechSetupPrompt(listener);

      closeSpeechSetup();
      expect(listener).not.toHaveBeenCalled();

      openSpeechSetup('offer');
      closeSpeechSetup();
      closeSpeechSetup();

      expect(getSpeechSetupView()).toEqual({ kind: 'closed' });
      expect(listener).toHaveBeenCalledTimes(2);
    });

    it('stops notifying after unsubscribe', () => {
      const listener = jest.fn();
      const unsubscribe = subscribeSpeechSetupPrompt(listener);

      unsubscribe();
      openSpeechSetup('offer');

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('offer seen flag', () => {
    it('reports not seen on a fresh store', async () => {
      storage.getItem.mockResolvedValue(null);

      await expect(hasSeenSpeechSetupOffer()).resolves.toBe(false);
      expect(storage.getItem).toHaveBeenCalledWith(SPEECH_SETUP_PROMPT_SEEN);
    });

    it('reports seen after marking it', async () => {
      storage.getItem.mockResolvedValue('1');

      await markSpeechSetupOfferSeen();

      expect(storage.setItem).toHaveBeenCalledWith(SPEECH_SETUP_PROMPT_SEEN, '1');
      await expect(hasSeenSpeechSetupOffer()).resolves.toBe(true);
    });

    it('fails safe as seen and reports the error when storage cannot be read', async () => {
      const error = new Error('storage unavailable');
      storage.getItem.mockRejectedValue(error);

      await expect(hasSeenSpeechSetupOffer()).resolves.toBe(true);
      expect(handleError).toHaveBeenCalledWith(error, 'speech.setupOfferRead', {
        showSnackbar: false,
      });
    });
  });
});
