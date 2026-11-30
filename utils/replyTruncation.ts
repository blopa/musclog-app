export type StopSignalSource = 'openai' | 'claude' | 'gemini';

const TRUNCATING_SIGNAL: Record<StopSignalSource, string> = {
  openai: 'length',
  claude: 'max_tokens',
  gemini: 'MAX_TOKENS',
};

export type StopSignal = {
  source: StopSignalSource;
  reason?: string | null;
};

export function isTruncatedStop(signal: StopSignal | undefined): boolean {
  return signal != null && signal.reason === TRUNCATING_SIGNAL[signal.source];
}
