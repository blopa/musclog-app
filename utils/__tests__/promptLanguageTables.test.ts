import { COACH_PRESETS } from '@/constants/coachPersonas';
import { PROMPT_LANGUAGES } from '@/constants/promptLanguages';
import { TURN_PATCH_FIELDS } from '@/utils/aiOnboarding/turnSchema';
import { setPromptLanguage } from '@/utils/promptLanguage';
import { prompts } from '@/utils/promptText';
import { NATIVE_VOICE_PROFILES } from '@/utils/voiceCommand/nativeTools';
import { SLOTS } from '@/utils/voiceCommand/schema';
import { VOICE_TOOLS } from '@/utils/voiceCommand/tools';

describe('tables built from prompt texts', () => {
  afterEach(() => setPromptLanguage('en-US'));

  it.each(PROMPT_LANGUAGES)('follow %s chosen after they were imported', (language) => {
    setPromptLanguage(language);

    expect(COACH_PRESETS.loggy.voice).toEqual(prompts.personas.loggy.voice);
    expect(SLOTS.meal.description).toBe(prompts.voice.slots.meal);
    expect(VOICE_TOOLS.copy_meal.promptLine).toBe(prompts.voice.tools.copy_meal.promptLine);
    expect(VOICE_TOOLS.copy_meal.native).toEqual({
      ...prompts.voice.tools.copy_meal.native,
      logsFood: true,
    });
    expect(TURN_PATCH_FIELDS.fullName.description).toBe(
      prompts.setup.turnSchema.patchFields.fullName
    );
    expect(NATIVE_VOICE_PROFILES.text.wording).toBe(prompts.voice.native.wording);
  });
});
