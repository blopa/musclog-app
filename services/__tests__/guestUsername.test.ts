import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { ensureGuestUsername, initialUsername } from '@/services/guestUsername';

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn(), set: jest.fn() },
}));

const mockGet = jest.mocked(SettingsService.get) as jest.Mock;
const mockSet = jest.mocked(SettingsService.set) as jest.Mock;

const USERNAME_PATTERN = /^(StrongLifter|PowerBuilder|IronAthlete)\d{4}$/;

describe('guestUsername', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSet.mockResolvedValue(undefined);
  });

  describe('ensureGuestUsername', () => {
    it('generates and stores a username when none is stored', async () => {
      mockGet.mockResolvedValue('');

      const username = await ensureGuestUsername();

      expect(username).toMatch(USERNAME_PATTERN);
      expect(mockSet).toHaveBeenCalledWith(SETTINGS.guestUsername, username);
    });

    it('keeps the stored username instead of replacing it', async () => {
      mockGet.mockResolvedValue('IronAthlete1234');

      await expect(ensureGuestUsername()).resolves.toBe('IronAthlete1234');
      expect(mockSet).not.toHaveBeenCalled();
    });

    it('rejects when the username cannot be stored, so skipping setup fails visibly', async () => {
      mockGet.mockResolvedValue('');
      mockSet.mockRejectedValue(new Error('disk full'));

      await expect(ensureGuestUsername()).rejects.toThrow('disk full');
    });
  });

  describe('initialUsername', () => {
    it('gives a new profile the name the person already saw', async () => {
      mockGet.mockResolvedValue('PowerBuilder4821');

      await expect(initialUsername('female')).resolves.toBe('PowerBuilder4821');
      expect(mockSet).not.toHaveBeenCalled();
    });

    it('generates a name when none was stored', async () => {
      mockGet.mockResolvedValue('');

      await expect(initialUsername('male')).resolves.toMatch(USERNAME_PATTERN);
      expect(mockSet).not.toHaveBeenCalled();
    });
  });
});
