import { getExtractMacrosFromLabelPrompt, getExtractMacrosFromLabelTextPrompt } from '../prompts';

describe.each([
  ['photo', getExtractMacrosFromLabelPrompt],
  ['OCR text', getExtractMacrosFromLabelTextPrompt],
])('the %s label prompt', (_, buildPrompt) => {
  it('leaves units and arithmetic to the app', () => {
    const prompt = buildPrompt();

    expect(prompt).not.toMatch(/kilojoule|\bkJ\b|4\.184/i);
    expect(prompt).not.toContain('without fiber');
    expect(prompt).not.toContain('Keep in mind the relation between macros and calories');
  });
});
