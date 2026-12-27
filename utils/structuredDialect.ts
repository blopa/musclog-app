export type StructuredDialect = 'openai' | 'gemini' | 'claude' | 'on-device' | 'gguf';

// Custom local servers enforce no schema, so a required field there costs a repair request.
export type MealSchemaDialect = StructuredDialect | 'optional';

export const isCloudDialect = (dialect: MealSchemaDialect): boolean =>
  dialect === 'openai' || dialect === 'gemini' || dialect === 'claude';

export function optionalSchemaProperty<T extends 'string' | 'number' | 'boolean'>(
  dialect: MealSchemaDialect,
  type: T,
  description: string,
  missingNote?: string
): { type: T | [T, 'null']; description: string } {
  const base = description.endsWith('.') ? description : `${description}.`;
  const formattedDescription = missingNote
    ? `${base} ${dialect === 'openai' ? 'null' : 'Omit it'} ${missingNote}`
    : description;

  return {
    type: dialect === 'openai' ? [type, 'null'] : type,
    description: formattedDescription,
  };
}
