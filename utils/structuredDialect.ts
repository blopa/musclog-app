export type StructuredDialect = 'openai' | 'gemini' | 'claude' | 'on-device' | 'gguf';

/**
 * The dialect a meal schema is written in: a provider's own, or `optional` for a custom local server,
 * which enforces no schema on its side. A required field it leaves out fails our own shape check and
 * costs a repair request, so for it (and for the small on-device models) nothing here is required.
 */
export type MealSchemaDialect = StructuredDialect | 'optional';

/**
 * Builds an optional JSON-schema property that is nullable (`[type, 'null']`) for OpenAI strict
 * mode and a plain omitted property for every other dialect.
 */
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
