import {
  AGE_MAX,
  AGE_MIN,
  BODY_FAT_MAX,
  BODY_FAT_MIN,
  type FieldIssue,
  flatToDocument,
  HEIGHT_CM_RANGE,
  missingRequiredFields,
  type OnboardingAnswersDraft,
  REQUIRED_FIELDS,
  WEIGHT_KG_RANGE,
} from '@/utils/aiOnboarding/contract';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { TRAINING_DAYS_OPTIONS } from '@/utils/onboardingTraining';
import { prompts, promptText } from '@/utils/promptText';

export type ChatPromptInput = {
  mode: 'onboarding' | 'profile';
  language: string;
  draft: OnboardingAnswersDraft;
  compact: boolean;
  today: Date;
  rejected?: FieldIssue[];
};

export function buildChatSystemPrompt(input: ChatPromptInput): string {
  const { mode, language, draft, compact, today, rejected = [] } = input;
  const known = JSON.stringify(flatToDocument(draft));
  const missing = missingRequiredFields(draft);

  const text = prompts.setup.chat;
  const issueText: Record<FieldIssue['code'], string> = text.issueText;
  const requiredNotes: Record<(typeof REQUIRED_FIELDS)[number], string> = text.requiredNotes;

  const lines = [promptText(text.opening, { date: formatLocalCalendarDayIso(today), language })];

  if (mode === 'profile') {
    lines.push(text.updatingProfile);
  } else {
    lines.push(
      promptText(text.required, {
        fields: REQUIRED_FIELDS.map((field) => requiredNotes[field]).join('; '),
      })
    );
  }

  lines.push(text.optional);

  if (!compact) {
    lines.push(
      promptText(text.ranges, {
        ageMin: AGE_MIN,
        ageMax: AGE_MAX,
        heightMin: HEIGHT_CM_RANGE[0],
        heightMax: HEIGHT_CM_RANGE[1],
        weightMin: WEIGHT_KG_RANGE[0],
        weightMax: WEIGHT_KG_RANGE[1],
        bodyFatMin: BODY_FAT_MIN,
        bodyFatMax: BODY_FAT_MAX,
        trainingDays: TRAINING_DAYS_OPTIONS.join(', '),
      })
    );
  }

  lines.push(
    mode === 'profile' ? text.doneProfile : text.doneOnboarding,
    promptText(text.collected, { known })
  );

  if (mode === 'onboarding') {
    lines.push(
      missing.length > 0
        ? promptText(text.stillNeeded, { missing: missing.join(', ') })
        : text.allCollected
    );
  }

  if (rejected.length > 0) {
    lines.push(
      promptText(text.rejected, {
        issues: rejected.map((issue) => `${issue.field} (${issueText[issue.code]})`).join(', '),
      })
    );
  }

  return lines.join('\n');
}
