import { HEADING_TEXT, INPUT_BG, INPUT_BORDER } from '@/components/website/websiteColors';

export const FIELD =
  'min-h-11 w-full min-w-0 rounded-control border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent-bright';

const BUTTON_BASE =
  'site-key min-h-11 rounded-control px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-50';

export const BUTTON = `${BUTTON_BASE} site-solid border border-border-light bg-bg-card text-text-primary hover:border-accent-bright aria-pressed:border-accent-bright aria-pressed:text-accent-bright`;

export const PRIMARY_BUTTON = `${BUTTON_BASE} site-tone-primary inline-flex items-center justify-center bg-accent-bright text-text-on-accent`;
export const FIELD_STYLE = {
  backgroundColor: INPUT_BG,
  borderColor: INPUT_BORDER,
  color: HEADING_TEXT,
};
