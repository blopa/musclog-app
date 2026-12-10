import { getExtractMacrosFromLabelPrompt, getExtractMacrosFromLabelTextPrompt } from '../prompts';

describe.each([
  ['photo', getExtractMacrosFromLabelPrompt],
  ['OCR text', getExtractMacrosFromLabelTextPrompt],
])('the %s label prompt', (_, buildPrompt) => {
  it('says how to read a label that gives energy in kilojoules', () => {
    expect(buildPrompt()).toContain('divide the kJ figure by 4.184');
  });

  it('asks for carbs without fiber', () => {
    expect(buildPrompt()).toContain('Report carbs without fiber');
  });
});
