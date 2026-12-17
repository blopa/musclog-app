import { ASSUMED_AGE, ageForCalculations } from '@/utils/ageGate';
import { calculationProfile } from '@/utils/calculationProfile';
import { trainingRules } from '@/utils/rules/training';

describe('calculationProfile', () => {
  it('answers a person with no profile from the assumed profile rules and the assumed age', () => {
    const assumed = trainingRules.assumedProfile;
    const expected = {
      gender: assumed.gender,
      age: ASSUMED_AGE,
      activityLevel: assumed.activityLevel,
      liftingExperience: assumed.liftingExperience,
      fitnessGoal: assumed.fitnessGoal,
    };

    expect(calculationProfile(null)).toEqual(expected);
    expect(calculationProfile(undefined)).toEqual(expected);
    expect(calculationProfile({})).toEqual(expected);
  });

  it('keeps what the person answered', () => {
    const born = new Date(1990, 0, 1).getTime();

    expect(
      calculationProfile({
        gender: 'female',
        dateOfBirth: born,
        activityLevel: 4,
        liftingExperience: 'advanced',
        fitnessGoal: 'strength',
      })
    ).toEqual({
      gender: 'female',
      age: ageForCalculations(born),
      activityLevel: 4,
      liftingExperience: 'advanced',
      fitnessGoal: 'strength',
    });
  });

  it('fills only the fields that are missing', () => {
    const profile = calculationProfile({ gender: 'male', liftingExperience: null });

    expect(profile.gender).toBe('male');
    expect(profile.liftingExperience).toBe(trainingRules.assumedProfile.liftingExperience);
  });

  it('does not read an implausible birthday as an age', () => {
    expect(calculationProfile({ dateOfBirth: Date.now() }).age).toBe(ASSUMED_AGE);
  });

  it.each([0, 6, -1, Number.NaN])('replaces the out-of-range activity level %s', (level) => {
    expect(calculationProfile({ activityLevel: level }).activityLevel).toBe(
      trainingRules.assumedProfile.activityLevel
    );
  });
});
