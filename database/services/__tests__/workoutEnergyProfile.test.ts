import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { loadWorkoutEnergyProfile } from '@/database/services/workoutEnergyProfile';
import { trainingRules } from '@/utils/rules/training';

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatestWeightKg: jest.fn(), getLatestHeightCm: jest.fn() },
}));
jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn() },
}));

const given = (user: object | null, weightKg: number | null, heightCm: number | null) => {
  (UserService.getCurrentUser as jest.Mock).mockResolvedValue(user);
  (UserMetricService.getLatestWeightKg as jest.Mock).mockResolvedValue(weightKg);
  (UserMetricService.getLatestHeightCm as jest.Mock).mockResolvedValue(heightCm);
};

describe('loadWorkoutEnergyProfile', () => {
  it('describes the user from the latest weight and height', async () => {
    given({ gender: 'female' }, 62, 168);

    expect(await loadWorkoutEnergyProfile()).toEqual({
      weightKg: 62,
      heightCm: 168,
      gender: 'female',
    });
  });

  it('falls back to the assumed height and gender when they are missing', async () => {
    given({ gender: undefined }, 70, null);

    expect(await loadWorkoutEnergyProfile()).toEqual({
      weightKg: 70,
      heightCm: trainingRules.assumedProfile.heightCm,
      gender: trainingRules.assumedProfile.gender,
    });
  });

  it('describes a person with no user row from their weight and height', async () => {
    given(null, 70, 180);

    expect(await loadWorkoutEnergyProfile()).toEqual({
      weightKg: 70,
      heightCm: 180,
      gender: trainingRules.assumedProfile.gender,
    });
  });

  it('uses the assumed height when a person has no user row and no height', async () => {
    given(null, 70, null);

    expect(await loadWorkoutEnergyProfile()).toEqual({
      weightKg: 70,
      heightCm: trainingRules.assumedProfile.heightCm,
      gender: trainingRules.assumedProfile.gender,
    });
  });

  it('is null without a weight', async () => {
    given({ gender: 'male' }, null, 170);
    expect(await loadWorkoutEnergyProfile()).toBeNull();

    given({ gender: 'male' }, 0, 170);
    expect(await loadWorkoutEnergyProfile()).toBeNull();

    given(null, null, 170);
    expect(await loadWorkoutEnergyProfile()).toBeNull();
  });
});
