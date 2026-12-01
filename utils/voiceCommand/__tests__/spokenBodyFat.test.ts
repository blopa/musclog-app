import { readSpokenBodyFat } from '@/utils/voiceCommand/spokenBodyFat';

describe('readSpokenBodyFat', () => {
  it.each([
    ['my body fat is 18.5 percent', 18.5],
    ['body fat 18,5%', 18.5],
    ['body fat 18.125%', 18.125],
    ['minha gordura corporal está em 24,3%', 24.3],
    ['mijn vetpercentage is 20,5', 20.5],
    ['moja tkanka tłuszczowa wynosi 21%', 21],
    ['мой процент жира 19%', 19],
    ['my body fat is twenty one point five percent', 21.5],
  ])('reads %s from the transcript', (transcript, expected) => {
    expect(readSpokenBodyFat(transcript)).toBe(expected);
  });

  it.each([
    'I weigh 18.5 percent',
    'body fat minus 18 percent',
    'body fat -18%',
    'body fat 18 or 20 percent',
    'body fat 101 percent',
    'body fat 0 percent',
    'body fat 18 kg',
    'body fat',
  ])('rejects %s', (transcript) => {
    expect(readSpokenBodyFat(transcript)).toBeNull();
  });
});
