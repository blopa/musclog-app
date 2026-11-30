export function needsFreeTierConsent(currentlyOn: boolean, nextValue: boolean): boolean {
  return !currentlyOn && nextValue;
}

export const AI_ACCURACY_CONSENT_KEY = 'ai.disclaimer.consent';

export function withAiAccuracyConsent(body: string, accuracy: string): string {
  return `${body}\n\n${accuracy}`;
}

export const OWN_AI_PROVIDERS = ['gemini', 'openai', 'claude', 'local'] as const;

export type OwnAiProvider = (typeof OWN_AI_PROVIDERS)[number];

export type AiConsentProvider = OwnAiProvider | 'gateway' | 'hosted';

export const AI_CONSENT_VERSION = 1;

export type AiConsentRecord = { version: number; at: number };

export type AiConsentRecords = Partial<Record<AiConsentProvider, AiConsentRecord>>;

const isRecordEntry = (value: unknown): value is AiConsentRecord =>
  typeof value === 'object' &&
  value !== null &&
  Number.isInteger((value as AiConsentRecord).version) &&
  Number.isFinite((value as AiConsentRecord).at);

export function parseAiConsentRecords(raw: string | null | undefined): AiConsentRecords {
  if (!raw) {
    return {};
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;

    return Object.fromEntries(
      Object.entries(parsed ?? {}).filter(([, value]) => isRecordEntry(value))
    ) as AiConsentRecords;
  } catch {
    return {};
  }
}

export function withAiConsentRecord(
  records: AiConsentRecords,
  provider: AiConsentProvider,
  version: number,
  at: number
): AiConsentRecords {
  return { ...records, [provider]: { version, at } };
}

export function hasCurrentAiConsent(records: AiConsentRecords, provider: OwnAiProvider): boolean {
  return records[provider]?.version === AI_CONSENT_VERSION;
}
