import { HEADING_TEXT, INPUT_BG, INPUT_BORDER } from '@/components/website/websiteColors';

export const FIELD =
  'min-h-11 w-full min-w-0 rounded-control border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent-bright';
export const BUTTON =
  'site-key min-h-11 rounded-control border border-border-light bg-bg-card px-3 py-2 text-sm font-semibold text-text-primary hover:border-accent-bright focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:border-accent-bright aria-pressed:text-accent-bright';
export const FIELD_STYLE = {
  backgroundColor: INPUT_BG,
  borderColor: INPUT_BORDER,
  color: HEADING_TEXT,
};
