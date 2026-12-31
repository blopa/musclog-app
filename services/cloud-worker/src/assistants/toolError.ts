export class ToolError extends Error {}

export const missingEntry = () =>
  new ToolError(
    'There is no such entry. It may have been changed or deleted in the app: read the day again and use the entry_id from there.'
  );
